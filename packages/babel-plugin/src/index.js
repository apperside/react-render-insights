const t = require('@babel/types');

module.exports = function({ types: babelTypes }) {
  return {
    name: 'react-render-insights',

    // Initialize per-file state to avoid parallel build issues
    pre(file) {
      file.set('hookIndex', 0);
      file.set('currentComponentName', null);
    },

    visitor: {
      // Track the current component being processed
      FunctionDeclaration(path, state) {
        if (isReactComponent(path)) {
          const componentName = path.node.id?.name || 'Anonymous';
          state.file.set('currentComponentName', componentName);
          state.file.set('hookIndex', 0);

          // Register component definition location
          if (componentName !== 'Anonymous') {
            const loc = path.node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            injectComponentRegistration(path, componentName, fileName, lineNumber);
          }
        }
      },

      FunctionExpression(path, state) {
        if (isReactComponent(path)) {
          // Try to get name from variable declarator or property
          const parent = path.parentPath;
          let componentName;
          if (parent.isVariableDeclarator()) {
            componentName = parent.node.id.name;
          } else if (parent.isObjectProperty()) {
            componentName = parent.node.key.name;
          } else {
            componentName = 'Anonymous';
          }
          state.file.set('currentComponentName', componentName);
          state.file.set('hookIndex', 0);

          // Register component definition location
          if (componentName !== 'Anonymous') {
            const loc = parent.node.loc || path.node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            injectComponentRegistration(path, componentName, fileName, lineNumber);
          }
        }
      },

      ArrowFunctionExpression(path, state) {
        if (isReactComponent(path)) {
          const parent = path.parentPath;
          let componentName;
          if (parent.isVariableDeclarator()) {
            componentName = parent.node.id.name;
          } else {
            componentName = 'Anonymous';
          }
          state.file.set('currentComponentName', componentName);
          state.file.set('hookIndex', 0);

          // Register component definition location
          if (componentName !== 'Anonymous') {
            const loc = parent.node.loc || path.node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            injectComponentRegistration(path, componentName, fileName, lineNumber);
          }
        }
      },

      // Detect hook calls and createContext calls, inject tracking
      CallExpression(path, state) {
        const { node } = path;

        // Check for createContext calls first (module-level, not inside components)
        if (isCreateContextCall(node)) {
          const contextVarName = extractContextVariableName(path);
          if (contextVarName) {
            const loc = node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            injectContextRegistration(path, contextVarName, fileName, lineNumber);
          }
          return;
        }

        // Check if this is a hook call
        if (!isHookCall(node)) {
          return;
        }

        const hookName = node.callee.name || node.callee.property?.name;
        const variableName = extractVariableName(path);

        // Read per-file state
        const currentComponentName = state.file.get('currentComponentName');
        const hookIndex = state.file.get('hookIndex');

        // Only skip if we're not inside a component
        // We still want to register hooks without variable names (like useEffect())
        // to capture their line numbers for navigation
        if (!currentComponentName) {
          return;
        }

        // Get source location
        const loc = node.loc;
        const fileName = state.file.opts.filename || 'unknown';
        const lineNumber = loc ? loc.start.line : 0;

        // Inject tracking call after the hook call
        // We wrap the parent statement to ensure we inject after the assignment
        const parentStatement = path.getStatementParent();

        if (parentStatement) {
          // Create: window[Symbol.for('react-render-insights')]?.registerHook?.(...)
          // Uses Symbol.for for security - harder to discover than string key
          // variableName can be null for hooks without assignment (like useEffect())
          const trackingCall = t.expressionStatement(
            t.optionalCallExpression(
              t.optionalMemberExpression(
                t.memberExpression(
                  t.identifier('window'),
                  // Computed access: window[Symbol.for('react-render-insights')]
                  t.callExpression(
                    t.memberExpression(t.identifier('Symbol'), t.identifier('for')),
                    [t.stringLiteral('react-render-insights')]
                  ),
                  true // computed: window[...]
                ),
                t.identifier('registerHook'),
                false,
                true  // optional chaining
              ),
              [
                variableName ? t.stringLiteral(variableName) : t.nullLiteral(),
                t.stringLiteral(hookName),
                t.numericLiteral(hookIndex),
                t.stringLiteral(currentComponentName),
                t.stringLiteral(fileName),
                t.numericLiteral(lineNumber)
              ],
              false
            )
          );

          parentStatement.insertAfter(trackingCall);
          state.file.set('hookIndex', hookIndex + 1);
        }
      },

      // Track JSX elements by injecting data-rri-source attribute
      // This provides reliable source location tracking that bypasses fiber._debugSource issues
      JSXElement(path, state) {
        const { node } = path;
        const openingElement = node.openingElement;

        // Get source location
        const loc = openingElement.loc;
        const fileName = state.file.opts.filename || 'unknown';
        const lineNumber = loc ? loc.start.line : 0;

        // Skip if no valid location or if in node_modules
        if (!lineNumber || fileName.includes('/node_modules/')) {
          return;
        }

        // Check if data-rri-source already exists (avoid duplicates)
        const hasSourceAttr = openingElement.attributes.some(
          attr => t.isJSXAttribute(attr) &&
                  t.isJSXIdentifier(attr.name) &&
                  attr.name.name === 'data-rri-source'
        );

        if (hasSourceAttr) {
          return;
        }

        // Check if element has a spread attribute like {...props} or {...rest}
        // If so, skip adding data-rri-source - the spread will bring it from props naturally
        // This allows instantiation location to propagate through component layers
        const hasSpread = openingElement.attributes.some(
          attr => t.isJSXSpreadAttribute(attr)
        );

        if (hasSpread) {
          return;
        }

        // Add data-rri-source with static value
        const sourceValue = `${fileName}:${lineNumber}`;
        const sourceAttr = t.jsxAttribute(
          t.jsxIdentifier('data-rri-source'),
          t.stringLiteral(sourceValue)
        );

        // Add the attribute to the opening element
        openingElement.attributes.push(sourceAttr);

        // Also track props for components (existing functionality)
        if (t.isJSXIdentifier(openingElement.name)) {
          const componentName = openingElement.name.name;

          // Only track props if it's a component (starts with capital letter)
          if (/^[A-Z]/.test(componentName)) {
            openingElement.attributes.forEach(attr => {
              if (t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name)) {
                const propName = attr.name.name;
                // Skip the data-rri-source we just added
                if (propName === 'data-rri-source') return;

                const propLoc = attr.loc;
                const propLineNumber = propLoc ? propLoc.start.line : 0;

                // Inject tracking call for this prop
                const trackingCall = t.expressionStatement(
                  t.optionalCallExpression(
                    t.optionalMemberExpression(
                      t.memberExpression(
                        t.identifier('window'),
                        t.callExpression(
                          t.memberExpression(t.identifier('Symbol'), t.identifier('for')),
                          [t.stringLiteral('react-render-insights')]
                        ),
                        true // computed
                      ),
                      t.identifier('registerProp'),
                      false,
                      true  // optional chaining
                    ),
                    [
                      t.stringLiteral(componentName),
                      t.stringLiteral(propName),
                      t.stringLiteral(fileName),
                      t.numericLiteral(propLineNumber)
                    ],
                    false
                  )
                );

                // Insert at the beginning of the program (executed once)
                const program = path.findParent(p => p.isProgram());
                if (program && !path.getData(`propTracked_${componentName}_${propName}`)) {
                  path.setData(`propTracked_${componentName}_${propName}`, true);
                  program.unshiftContainer('body', trackingCall);
                }
              }
            });
          }
        }
      }
    }
  };
};

// A hook name, per the Rules of Hooks convention: `use` followed by an
// uppercase letter (covers all built-in AND custom hooks, present and
// future), plus React 19's bare `use`. Matching every hook keeps the
// injected hook indices aligned with React's internal hook order.
function isHookName(name) {
  return /^use[A-Z]/.test(name) || name === 'use';
}

// Check if a node is a React hook call
function isHookCall(node) {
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
    if (t.isIdentifier(object) && object.name === 'React' &&
        t.isIdentifier(property) && isHookName(property.name)) {
      return true;
    }
  }

  return false;
}

// Check if a node is a createContext call
function isCreateContextCall(node) {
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
    if (t.isIdentifier(object) && object.name === 'React' &&
        t.isIdentifier(property) && property.name === 'createContext') {
      return true;
    }
  }

  return false;
}

// Extract context variable name from createContext assignment
// e.g., const ThemeContext = createContext(...) => 'ThemeContext'
function extractContextVariableName(path) {
  const parent = path.parentPath;

  // const ThemeContext = createContext(...)
  if (parent.isVariableDeclarator() && t.isIdentifier(parent.node.id)) {
    return parent.node.id.name;
  }

  return null;
}

// Extract variable name from hook assignment
function extractVariableName(path) {
  const parent = path.parentPath;

  // const value = useState(0)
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
 * Check if a node contains JSX anywhere in its expression tree
 * Handles conditional expressions, logical expressions, and parenthesized expressions
 */
function containsJSX(node) {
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

/**
 * Get the component name from a function path
 */
function getComponentName(path) {
  const { node } = path;

  // Function declaration: function MyComponent() {}
  if (node.id?.name) {
    return node.id.name;
  }

  // Variable assignment: const MyComponent = () => {}
  const parent = path.parentPath;
  if (parent?.isVariableDeclarator() && parent.node.id?.name) {
    return parent.node.id.name;
  }

  return null;
}

/**
 * Check if a function is a React component
 *
 * Handles:
 * - Multiple return statements (any JSX return = component)
 * - Implicit arrow function returns: () => <div />
 * - Conditional expressions: () => cond ? <A /> : <B />
 * - Logical expressions: () => cond && <div />
 * - Early exit for performance
 * - Skips nested functions to avoid false positives
 */
function isReactComponent(path) {
  const { node } = path;

  // First, check naming convention (cheap check first)
  const name = getComponentName(path);
  if (!name || !/^[A-Z]/.test(name)) {
    return false;
  }

  // Check for arrow function with implicit return (body is not a block)
  if (t.isArrowFunctionExpression(node) && !t.isBlockStatement(node.body)) {
    const body = node.body;

    // Direct JSX: () => <div />
    if (t.isJSXElement(body) || t.isJSXFragment(body)) {
      return true;
    }

    // Conditional/logical with JSX: () => cond && <div /> or () => cond ? <A /> : <B />
    if (containsJSX(body)) {
      return true;
    }

    return false;
  }

  // For block bodies, check return statements
  let returnsJSX = false;

  path.traverse({
    // Skip nested functions - they might be child components or callbacks
    'FunctionDeclaration|FunctionExpression|ArrowFunctionExpression'(nestedPath) {
      nestedPath.skip();
    },

    ReturnStatement(returnPath) {
      if (returnsJSX) return; // Already found JSX

      const argument = returnPath.node.argument;
      if (!argument) return; // return; or return undefined;

      // Check if return contains JSX (handles direct JSX, conditionals, and logical expressions)
      if (containsJSX(argument)) {
        returnsJSX = true;
        returnPath.stop(); // Early exit for performance
      }
    }
  });

  return returnsJSX;
}

// Inject component registration call at the top of the program
function injectComponentRegistration(path, componentName, fileName, lineNumber) {
  // Create: window[Symbol.for('react-render-insights')]?.registerComponent?.(...)
  const trackingCall = t.expressionStatement(
    t.optionalCallExpression(
      t.optionalMemberExpression(
        t.memberExpression(
          t.identifier('window'),
          t.callExpression(
            t.memberExpression(t.identifier('Symbol'), t.identifier('for')),
            [t.stringLiteral('react-render-insights')]
          ),
          true // computed
        ),
        t.identifier('registerComponent'),
        false,
        true  // optional chaining
      ),
      [
        t.stringLiteral(componentName),
        t.stringLiteral(fileName),
        t.numericLiteral(lineNumber)
      ],
      false
    )
  );

  // Insert at the beginning of the program (executed once when module loads)
  const program = path.findParent(p => p.isProgram());
  if (program && !path.getData(`componentTracked_${componentName}`)) {
    // Mark as tracked to avoid duplicates
    path.setData(`componentTracked_${componentName}`, true);
    program.unshiftContainer('body', trackingCall);
  }
}

// Inject context registration call after the createContext call
// This passes the actual context object reference (not just the name string)
// so we can match it at runtime when walking fiber.dependencies
function injectContextRegistration(path, contextVarName, fileName, lineNumber) {
  // Create: window[Symbol.for('react-render-insights')]?.registerContext?.(ThemeContext, 'ThemeContext', fileName, lineNumber)
  // Note: First argument is the identifier (actual object), second is the string name
  const trackingCall = t.expressionStatement(
    t.optionalCallExpression(
      t.optionalMemberExpression(
        t.memberExpression(
          t.identifier('window'),
          t.callExpression(
            t.memberExpression(t.identifier('Symbol'), t.identifier('for')),
            [t.stringLiteral('react-render-insights')]
          ),
          true // computed
        ),
        t.identifier('registerContext'),
        false,
        true  // optional chaining
      ),
      [
        t.identifier(contextVarName),      // The actual context object reference
        t.stringLiteral(contextVarName),   // The string name for display
        t.stringLiteral(fileName),
        t.numericLiteral(lineNumber)
      ],
      false
    )
  );

  // Insert AFTER the createContext statement (so the variable exists)
  const parentStatement = path.getStatementParent();
  if (parentStatement && !path.getData(`contextTracked_${contextVarName}`)) {
    // Mark as tracked to avoid duplicates
    path.setData(`contextTracked_${contextVarName}`, true);
    parentStatement.insertAfter(trackingCall);
  }
}
