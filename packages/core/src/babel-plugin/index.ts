/**
 * Babel plugin: compile-time hook/component/context registration.
 *
 * React only exposes hooks as an ordered linked list ("Hook 0, Hook 1...").
 * This plugin runs at build time, where variable names still exist, and
 * injects registration calls that map each hook index back to its source
 * name. The runtime half (installed by init()) receives those calls via
 * globalThis[Symbol.for('react-render-insights')]; when the runtime is
 * absent the optional chaining makes every injected call a no-op.
 */

import * as t from '@babel/types';
import type { NodePath, PluginObj, PluginPass } from '@babel/core';

const INSIGHTS_KEY = 'react-render-insights';

/** Per-component state while traversing lexically nested functions. */
interface ComponentFrame {
  name: string;
  hookIndex: number;
}

type ComponentFunction = t.FunctionDeclaration | t.FunctionExpression | t.ArrowFunctionExpression;

export default function reactRenderInsights(): PluginObj<PluginPass> {
  return {
    name: 'react-render-insights',

    // Initialize per-file pass state to avoid parallel build issues
    pre() {
      // Stack of frames for lexically nested components. A stack (rather
      // than a single "current component") is what lets a parent's hooks
      // after a nested component stay attributed to the parent.
      this.set('componentStack', [] as ComponentFrame[]);
      // Component:prop pairs that already have a registerProp call emitted.
      this.set('trackedProps', new Set<string>());
    },

    visitor: {
      // Track the component being processed via enter/exit so the frame is
      // popped when the function ends instead of leaking into siblings
      FunctionDeclaration: {
        enter(path, state) {
          if (isReactComponent(path)) {
            const componentName = path.node.id?.name || 'Anonymous';
            pushComponentFrame(path, state, componentName, path.node.loc);
          }
        },
        exit(path, state) {
          popComponentFrame(path, state);
        },
      },

      FunctionExpression: {
        enter(path, state) {
          if (isReactComponent(path)) {
            // Try to get name from variable declarator or property
            const parent = path.parentPath;
            let componentName = 'Anonymous';
            if (parent.isVariableDeclarator() && t.isIdentifier(parent.node.id)) {
              componentName = parent.node.id.name;
            } else if (parent.isObjectProperty() && t.isIdentifier(parent.node.key)) {
              componentName = parent.node.key.name;
            }
            pushComponentFrame(path, state, componentName, parent.node.loc || path.node.loc);
          }
        },
        exit(path, state) {
          popComponentFrame(path, state);
        },
      },

      ArrowFunctionExpression: {
        enter(path, state) {
          if (isReactComponent(path)) {
            const parent = path.parentPath;
            const componentName =
              parent.isVariableDeclarator() && t.isIdentifier(parent.node.id)
                ? parent.node.id.name
                : 'Anonymous';
            pushComponentFrame(path, state, componentName, parent.node.loc || path.node.loc);
          }
        },
        exit(path, state) {
          popComponentFrame(path, state);
        },
      },

      // Detect hook calls and createContext calls, inject tracking
      CallExpression(path, state) {
        const { node } = path;

        // Check for createContext calls first (module-level, not inside components)
        if (isCreateContextCall(node)) {
          const contextVarName = extractContextVariableName(path);
          if (contextVarName) {
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = node.loc ? node.loc.start.line : 0;
            injectContextRegistration(path, contextVarName, fileName, lineNumber);
          }
          return;
        }

        if (!isHookCall(node)) {
          return;
        }

        const callee = node.callee;
        const hookName = t.isIdentifier(callee)
          ? callee.name
          : t.isMemberExpression(callee) && t.isIdentifier(callee.property)
            ? callee.property.name
            : null;
        if (!hookName) {
          return;
        }

        const variableName = extractVariableName(path);

        // Attribute the hook to the innermost enclosing component. Hooks
        // outside any component (e.g. in module-level custom hook bodies)
        // are skipped: their runtime indices belong to whichever component
        // calls the custom hook, which static analysis can't know.
        const componentStack = state.get('componentStack') as ComponentFrame[];
        const frame = componentStack[componentStack.length - 1];
        if (!frame) {
          return;
        }

        const fileName = state.file.opts.filename || 'unknown';
        const lineNumber = node.loc ? node.loc.start.line : 0;

        // Inject the tracking call after the statement containing the hook
        // call, so it runs right after the assignment
        const parentStatement = path.getStatementParent();
        if (parentStatement) {
          // variableName can be null for hooks without assignment (like useEffect())
          parentStatement.insertAfter(
            createRuntimeCall('registerHook', [
              variableName ? t.stringLiteral(variableName) : t.nullLiteral(),
              t.stringLiteral(hookName),
              t.numericLiteral(frame.hookIndex),
              t.stringLiteral(frame.name),
              t.stringLiteral(fileName),
              t.numericLiteral(lineNumber),
            ])
          );
          frame.hookIndex += 1;
        }
      },

      // Track JSX elements by injecting a data-rri-source attribute — a
      // reliable source location that bypasses fiber._debugSource issues
      JSXElement(path, state) {
        const openingElement = path.node.openingElement;

        const fileName = state.file.opts.filename || 'unknown';
        const lineNumber = openingElement.loc ? openingElement.loc.start.line : 0;

        // Skip if no valid location or if in node_modules
        if (!lineNumber || fileName.includes('/node_modules/')) {
          return;
        }

        // Check if data-rri-source already exists (avoid duplicates)
        const hasSourceAttr = openingElement.attributes.some(
          (attr) =>
            t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === 'data-rri-source'
        );
        if (hasSourceAttr) {
          return;
        }

        // A spread attribute like {...props} may already carry a
        // data-rri-source from the instantiation site; skip so the spread's
        // location propagates through component layers
        const hasSpread = openingElement.attributes.some((attr) => t.isJSXSpreadAttribute(attr));
        if (hasSpread) {
          return;
        }

        openingElement.attributes.push(
          t.jsxAttribute(t.jsxIdentifier('data-rri-source'), t.stringLiteral(`${fileName}:${lineNumber}`))
        );

        // Also register prop source locations for component elements
        // (identified by their capitalized names)
        if (t.isJSXIdentifier(openingElement.name) && /^[A-Z]/.test(openingElement.name.name)) {
          const componentName = openingElement.name.name;

          openingElement.attributes.forEach((attr) => {
            if (!t.isJSXAttribute(attr) || !t.isJSXIdentifier(attr.name)) {
              return;
            }
            const propName = attr.name.name;
            // Skip the data-rri-source we just added
            if (propName === 'data-rri-source') {
              return;
            }

            // Register at the top of the program, once per component/prop
            // pair. Dedup is file-scoped: keying it on the JSXElement path
            // would emit one call per JSX usage.
            const trackedProps = state.get('trackedProps') as Set<string>;
            const propKey = `${componentName}:${propName}`;
            const program = path.findParent((p) => p.isProgram());
            if (program && !trackedProps.has(propKey)) {
              trackedProps.add(propKey);
              (program as NodePath<t.Program>).unshiftContainer(
                'body',
                createRuntimeCall('registerProp', [
                  t.stringLiteral(componentName),
                  t.stringLiteral(propName),
                  t.stringLiteral(fileName),
                  t.numericLiteral(attr.loc ? attr.loc.start.line : 0),
                ])
              );
            }
          });
        }
      },
    },
  };
}

/**
 * Build `globalThis[Symbol.for('react-render-insights')]?.<method>?.(...args)`.
 * Optional chaining on both the symbol slot and the method makes every
 * injected call a silent no-op when the runtime isn't installed.
 */
function createRuntimeCall(method: string, args: t.Expression[]): t.ExpressionStatement {
  return t.expressionStatement(
    t.optionalCallExpression(
      t.optionalMemberExpression(
        t.memberExpression(
          t.identifier('globalThis'),
          t.callExpression(t.memberExpression(t.identifier('Symbol'), t.identifier('for')), [
            t.stringLiteral(INSIGHTS_KEY),
          ]),
          true // computed: globalThis[...]
        ),
        t.identifier(method),
        false,
        true // optional chaining
      ),
      args,
      false
    )
  );
}

/**
 * Push a frame for a component whose body is being traversed, and register
 * its definition location. Paired with popComponentFrame on the visitor's
 * exit — only paths that pushed a frame (marked via path data) pop one.
 */
function pushComponentFrame(
  path: NodePath,
  state: PluginPass,
  componentName: string,
  loc: t.SourceLocation | null | undefined
): void {
  const stack = state.get('componentStack') as ComponentFrame[];
  stack.push({ name: componentName, hookIndex: 0 });
  path.setData('rriComponentFrame', true);

  if (componentName !== 'Anonymous') {
    const fileName = state.file.opts.filename || 'unknown';
    const lineNumber = loc ? loc.start.line : 0;
    injectComponentRegistration(path, componentName, fileName, lineNumber);
  }
}

function popComponentFrame(path: NodePath, state: PluginPass): void {
  if (!path.getData('rriComponentFrame')) {
    return;
  }
  (state.get('componentStack') as ComponentFrame[]).pop();
}

/**
 * A hook name, per the Rules of Hooks convention: `use` followed by an
 * uppercase letter (covers all built-in AND custom hooks, present and
 * future), plus React 19's bare `use`. Matching every hook keeps the
 * injected hook indices aligned with React's internal hook order.
 */
function isHookName(name: string): boolean {
  return /^use[A-Z]/.test(name) || name === 'use';
}

function isHookCall(node: t.Node): boolean {
  if (!t.isCallExpression(node)) {
    return false;
  }

  const { callee } = node;

  // Direct hook call: useState(), useMyCustomHook()
  if (t.isIdentifier(callee) && isHookName(callee.name)) {
    return true;
  }

  // Member expression: React.useState()
  if (t.isMemberExpression(callee)) {
    const { object, property } = callee;
    if (t.isIdentifier(object) && object.name === 'React' && t.isIdentifier(property) && isHookName(property.name)) {
      return true;
    }
  }

  return false;
}

function isCreateContextCall(node: t.Node): boolean {
  if (!t.isCallExpression(node)) {
    return false;
  }

  const { callee } = node;

  // Direct call: createContext(...)
  if (t.isIdentifier(callee) && callee.name === 'createContext') {
    return true;
  }

  // Member expression: React.createContext(...)
  if (t.isMemberExpression(callee)) {
    const { object, property } = callee;
    if (
      t.isIdentifier(object) &&
      object.name === 'React' &&
      t.isIdentifier(property) &&
      property.name === 'createContext'
    ) {
      return true;
    }
  }

  return false;
}

/** `const ThemeContext = createContext(...)` → 'ThemeContext' */
function extractContextVariableName(path: NodePath<t.CallExpression>): string | null {
  const parent = path.parentPath;

  if (parent.isVariableDeclarator() && t.isIdentifier(parent.node.id)) {
    return parent.node.id.name;
  }

  return null;
}

/** Extract the variable name a hook call is assigned to, if any. */
function extractVariableName(path: NodePath<t.CallExpression>): string | null {
  const parent = path.parentPath;

  if (parent.isVariableDeclarator()) {
    const id = parent.node.id;

    // const [count, setCount] = useState(0)
    if (t.isArrayPattern(id) && id.elements.length > 0) {
      const firstElement = id.elements[0];
      if (t.isIdentifier(firstElement)) {
        return firstElement.name;
      }
    }

    // const count = useMemo(() => ...)
    if (t.isIdentifier(id)) {
      return id.name;
    }

    // const { value } = useContext(...)
    if (t.isObjectPattern(id) && id.properties.length > 0) {
      const firstProp = id.properties[0];
      if (t.isObjectProperty(firstProp) && t.isIdentifier(firstProp.value)) {
        return firstProp.value.name;
      }
    }
  }

  return null;
}

/**
 * Check if a node contains JSX anywhere in its expression tree.
 * Handles conditional, logical, and parenthesized expressions.
 */
function containsJSX(node: t.Node | null | undefined): boolean {
  if (!node) return false;

  // Direct JSX
  if (t.isJSXElement(node) || t.isJSXFragment(node)) {
    return true;
  }

  // Conditional: condition ? <A /> : <B />
  if (t.isConditionalExpression(node)) {
    return containsJSX(node.consequent) || containsJSX(node.alternate);
  }

  // Logical: condition && <div /> or condition || <fallback />
  if (t.isLogicalExpression(node)) {
    return containsJSX(node.left) || containsJSX(node.right);
  }

  // Parenthesized: (<div />)
  if (t.isParenthesizedExpression(node)) {
    return containsJSX(node.expression);
  }

  return false;
}

/** Component name from a function path: its own id, or the variable it's assigned to. */
function getComponentName(path: NodePath<ComponentFunction>): string | null {
  const { node } = path;

  // Function declaration: function MyComponent() {}
  if ('id' in node && node.id?.name) {
    return node.id.name;
  }

  // Variable assignment: const MyComponent = () => {}
  const parent = path.parentPath;
  if (parent?.isVariableDeclarator() && t.isIdentifier(parent.node.id)) {
    return parent.node.id.name;
  }

  return null;
}

/**
 * Check if a function is a React component.
 *
 * Handles:
 * - Multiple return statements (any JSX return = component)
 * - Implicit arrow function returns: () => <div />
 * - Conditional expressions: () => cond ? <A /> : <B />
 * - Logical expressions: () => cond && <div />
 * - Early exit for performance
 * - Skips nested functions to avoid false positives
 */
function isReactComponent(path: NodePath<ComponentFunction>): boolean {
  const { node } = path;

  // First, check naming convention (cheap check first)
  const name = getComponentName(path);
  if (!name || !/^[A-Z]/.test(name)) {
    return false;
  }

  // Arrow function with implicit return (body is not a block)
  if (t.isArrowFunctionExpression(node) && !t.isBlockStatement(node.body)) {
    return containsJSX(node.body);
  }

  // For block bodies, check return statements
  let returnsJSX = false;

  path.traverse({
    // Skip nested functions - they might be child components or callbacks
    Function(nestedPath) {
      nestedPath.skip();
    },

    ReturnStatement(returnPath) {
      const argument = returnPath.node.argument;
      if (!argument) return; // return; or return undefined;

      if (containsJSX(argument)) {
        returnsJSX = true;
        returnPath.stop(); // Early exit for performance
      }
    },
  });

  return returnsJSX;
}

/** Register a component's definition location, once, at the top of the program. */
function injectComponentRegistration(
  path: NodePath,
  componentName: string,
  fileName: string,
  lineNumber: number
): void {
  const program = path.findParent((p) => p.isProgram());
  if (program && !path.getData(`componentTracked_${componentName}`)) {
    path.setData(`componentTracked_${componentName}`, true);
    (program as NodePath<t.Program>).unshiftContainer(
      'body',
      createRuntimeCall('registerComponent', [
        t.stringLiteral(componentName),
        t.stringLiteral(fileName),
        t.numericLiteral(lineNumber),
      ])
    );
  }
}

/**
 * Register a context after its createContext statement (so the variable
 * exists). The first argument is the identifier itself — the runtime keys
 * the registry on the actual context object so it can be matched while
 * walking fiber.dependencies.
 */
function injectContextRegistration(
  path: NodePath<t.CallExpression>,
  contextVarName: string,
  fileName: string,
  lineNumber: number
): void {
  const parentStatement = path.getStatementParent();
  if (parentStatement && !path.getData(`contextTracked_${contextVarName}`)) {
    path.setData(`contextTracked_${contextVarName}`, true);
    parentStatement.insertAfter(
      createRuntimeCall('registerContext', [
        t.identifier(contextVarName),
        t.stringLiteral(contextVarName),
        t.stringLiteral(fileName),
        t.numericLiteral(lineNumber),
      ])
    );
  }
}
