/**
 * The `local` plugin's `no-host-globals` rule: `no-restricted-globals` for long lists of names. Its option names an
 * area of the code, whose banned names and messages stay in the module that defines the area: the configuration ESLint
 * computes and merges for every file stays small. Like `no-restricted-globals`, it reports each value reference to a
 * global the file does not declare or shadow; a name used only as a type reaches no runtime.
 */

/**
 * The plugin for the given areas, each `{ banned, messageOf }`: a `Set` of global names and the message for each.
 */
export function hostGlobalsPlugin(areas) {
    const rule = {
        meta: {
            type: 'problem',
            docs: { description: 'Disallow the host globals an area of the code reaches only through parameters' },
            schema: [{ enum: Object.keys(areas) }],
            messages: { restricted: 'Unexpected use of \'{{name}}\'. {{message}}' },
        },
        create(context) {
            const { banned, messageOf } = areas[context.options[0]]
            const report = (reference) => {
                const { name } = reference.identifier

                if (banned.has(name) && reference.isValueReference !== false) {
                    context.report({ node: reference.identifier, messageId: 'restricted', data: { name, message: messageOf(name) } })
                }
            }

            return {
                Program(program) {
                    const globalScope = context.sourceCode.getScope(program)

                    // Globals the configuration declares are resolved to variables without a definition; the rest stay unresolved.
                    for (const variable of globalScope.variables) {
                        if (variable.defs.length === 0) variable.references.forEach(report)
                    }
                    globalScope.through.forEach(report)
                },
            }
        },
    }

    return { meta: { name: 'local' }, rules: { 'no-host-globals': rule } }
}
