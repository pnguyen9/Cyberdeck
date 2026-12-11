import { effectScope, type EffectScope } from 'vue'

const scopes: EffectScope[] = []

/** Runs a presenter in an effect scope, stopped by `stopScopes`, as a component's setup would. */
export function inScope<Presenter>(create: () => Presenter): Presenter {
    const scope = effectScope()

    scopes.push(scope)
    const presenter = scope.run(create)

    if (presenter === undefined) {
        throw new Error('The effect scope ran nothing')
    }
    return presenter
}

/** Stops every scope `inScope` started, as unmounting the component would. */
export function stopScopes() {
    scopes.splice(0).forEach(scope => scope.stop())
}
