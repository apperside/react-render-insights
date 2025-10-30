const t = require('@babel/types');

// Known React hook names
const HOOK_NAMES = new Set([
  'useState',
  'useEffect',
  'useLayoutEffect',
  'useMemo',
  'useCallback',
  'useRef',
  'useContext',
  'useReducer',
  'useImperativeHandle',
  'useDebugValue'
]);

module.exports = function({ types: babelTypes }) {
  let hookIndex = 0;
  let currentComponentName = null;

  return {
    name: 'react-render-insights',
    visitor: {
      // Track the current component being processed
      FunctionDeclaration(path, state) {
        if (isReactComponent(path)) {
          currentComponentName = path.node.id?.name || 'Anonymous';
          hookIndex = 0;

          // Register component definition location
          if (currentComponentName !== 'Anonymous') {
            const loc = path.node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            console.log(`[Babel Plugin] Detected FunctionDeclaration component: ${currentComponentName} at ${fileName}:${lineNumber}`);
            injectComponentRegistration(path, currentComponentName, fileName, lineNumber);
          }
        }
      },

      FunctionExpression(path, state) {
        if (isReactComponent(path)) {
          // Try to get name from variable declarator or property
          const parent = path.parentPath;
          if (parent.isVariableDeclarator()) {
            currentComponentName = parent.node.id.name;
          } else if (parent.isObjectProperty()) {
            currentComponentName = parent.node.key.name;
          } else {
            currentComponentName = 'Anonymous';
          }
          hookIndex = 0;

          // Register component definition location
          if (currentComponentName !== 'Anonymous') {
            const loc = parent.node.loc || path.node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            injectComponentRegistration(path, currentComponentName, fileName, lineNumber);
          }
        }
      },

      ArrowFunctionExpression(path, state) {
        if (isReactComponent(path)) {
          const parent = path.parentPath;
          if (parent.isVariableDeclarator()) {
            currentComponentName = parent.node.id.name;
          } else {
            currentComponentName = 'Anonymous';
          }
          hookIndex = 0;

          // Register component definition location
          if (currentComponentName !== 'Anonymous') {
            const loc = parent.node.loc || path.node.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;
            console.log(`[Babel Plugin] Detected ArrowFunction component: ${currentComponentName} at ${fileName}:${lineNumber}`);
            injectComponentRegistration(path, currentComponentName, fileName, lineNumber);
          }
        }
      },

      // Detect hook calls and inject tracking
      CallExpression(path, state) {
        const { node } = path;

        // Check if this is a hook call
        if (!isHookCall(node)) {
          return;
        }

        const hookName = node.callee.name || node.callee.property?.name;
        const variableName = extractVariableName(path);

        if (!variableName || !currentComponentName) {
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
          // Create: window.__REACT_RENDER_INSIGHTS__?.registerHook?.(hookName, hookType, hookIndex, componentName, fileName, lineNumber)
          const trackingCall = t.expressionStatement(
            t.optionalCallExpression(
              t.optionalMemberExpression(
                t.memberExpression(
                  t.identifier('window'),
                  t.identifier('__REACT_RENDER_INSIGHTS__')
                ),
                t.identifier('registerHook'),
                false,
                true  // optional chaining
              ),
              [
                t.stringLiteral(variableName),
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
          hookIndex++;
        }
      },

      // Track JSX prop definitions for click-to-source
      JSXElement(path, state) {
        const { node } = path;
        const openingElement = node.openingElement;

        if (!t.isJSXIdentifier(openingElement.name)) {
          return;
        }

        const componentName = openingElement.name.name;

        // Only track if it's a component (starts with capital letter)
        if (!/^[A-Z]/.test(componentName)) {
          return;
        }

        // Track each prop with its source location
        openingElement.attributes.forEach(attr => {
          if (t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name)) {
            const propName = attr.name.name;
            const loc = attr.loc;
            const fileName = state.file.opts.filename || 'unknown';
            const lineNumber = loc ? loc.start.line : 0;

            // Inject tracking call for this prop
            // window.__REACT_RENDER_INSIGHTS__?.registerProp?.(componentName, propName, fileName, lineNumber)
            const trackingCall = t.expressionStatement(
              t.optionalCallExpression(
                t.optionalMemberExpression(
                  t.memberExpression(
                    t.identifier('window'),
                    t.identifier('__REACT_RENDER_INSIGHTS__')
                  ),
                  t.identifier('registerProp'),
                  false,
                  true  // optional chaining
                ),
                [
                  t.stringLiteral(componentName),
                  t.stringLiteral(propName),
                  t.stringLiteral(fileName),
                  t.numericLiteral(lineNumber)
                ],
                false
              )
            );

            // Insert at the beginning of the program (executed once)
            const program = path.findParent(p => p.isProgram());
            if (program && !path.getData('propTracked')) {
              // Mark as tracked to avoid duplicates
              path.setData('propTracked', true);
              program.unshiftContainer('body', trackingCall);
            }
          }
        });
      }
    }
  };
};

// Check if a node is a React hook call
function isHookCall(node) {
  if (!t.isCallExpression(node)) {
    return false;
  }

  const { callee } = node;

  // Direct hook call: useState()
  if (t.isIdentifier(callee) && HOOK_NAMES.has(callee.name)) {
    return true;
  }

  // Member expression: React.useState()
  if (t.isMemberExpression(callee)) {
    const { object, property } = callee;
    if (t.isIdentifier(object) && object.name === 'React' &&
        t.isIdentifier(property) && HOOK_NAMES.has(property.name)) {
      return true;
    }
  }

  return false;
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

// Check if a function is a React component
function isReactComponent(path) {
  const { node } = path;

  // Must return JSX
  let returnsJSX = false;

  path.traverse({
    ReturnStatement(returnPath) {
      const argument = returnPath.node.argument;
      if (argument && (t.isJSXElement(argument) || t.isJSXFragment(argument))) {
        returnsJSX = true;
        returnPath.stop();
      }
    }
  });

  if (!returnsJSX) {
    return false;
  }

  // Function name should start with capital letter (component convention)
  const name = node.id?.name;
  if (name && /^[A-Z]/.test(name)) {
    return true;
  }

  // Or be assigned to a variable with capital letter
  const parent = path.parentPath;
  if (parent.isVariableDeclarator()) {
    const varName = parent.node.id.name;
    if (varName && /^[A-Z]/.test(varName)) {
      return true;
    }
  }

  return false;
}

// Inject component registration call at the top of the program
function injectComponentRegistration(path, componentName, fileName, lineNumber) {
  console.log(`[Babel Plugin] injectComponentRegistration called for ${componentName} at ${fileName}:${lineNumber}`);

  // Create: window.__REACT_RENDER_INSIGHTS__?.registerComponent?.(componentName, fileName, lineNumber)
  const trackingCall = t.expressionStatement(
    t.optionalCallExpression(
      t.optionalMemberExpression(
        t.memberExpression(
          t.identifier('window'),
          t.identifier('__REACT_RENDER_INSIGHTS__')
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
    console.log(`[Babel Plugin] Injecting registration call for ${componentName}`);
    // Mark as tracked to avoid duplicates
    path.setData(`componentTracked_${componentName}`, true);
    program.unshiftContainer('body', trackingCall);
  } else {
    console.log(`[Babel Plugin] Skipping injection (already tracked or no program found) for ${componentName}`);
  }
}
