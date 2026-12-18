// The clock and chance are outside inputs: code that reads them directly gives results no test can repeat.
export const clockRestrictions = (clockMessage, chanceMessage) => [
    { object: 'Date', property: 'now', message: clockMessage },
    { object: 'Math', property: 'random', message: chanceMessage },
]

export const newDateRestriction = (message) => ({ selector: "NewExpression[callee.name='Date'][arguments.length=0]", message })
