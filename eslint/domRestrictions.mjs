// Rendering goes through reactive state and templates, never raw HTML or DOM lookups.
const domMessage = 'Render through Vue templates; a template ref covers focus, measuring and scrolling.'
const domRestriction = (property) => ({ property, message: domMessage })

// The `no-restricted-properties` entries every source file carries; a block that sets the rule again spreads them first.
export const domRestrictions = [
    { object: 'document', ...domRestriction('write') },
    ...[
        'innerHTML',
        'outerHTML',
        'insertAdjacentHTML',
        'querySelector',
        'querySelectorAll',
        'getElementById',
        'getElementsByClassName',
        'getElementsByTagName',
    ].map(domRestriction),
]
