import { normalizeName } from '../format/names'
import { styleClassName } from '../format/authorCss'
import type { Environment, TextStyle } from '../format/storyFormat'
import { readStyleProperty, type StyleProperty } from '../format/textStyles'
import type { StyleDeclaration } from '../importer/importTypes'

/**
 * The project's styles, those the import declares, and the styles named after a single property,
 * created on first use: `[style: italic]` needs no declaration.
 */
export class StyleRegistry {
    private readonly styles: TextStyle[]

    constructor(
        existing: readonly TextStyle[],
        declared: readonly StyleDeclaration[],
        private readonly environment: Environment,
        private readonly cssClasses: ReadonlySet<string> = new Set(),
    ) {
        this.styles = [...existing]

        for (const declaration of declared) {
            const properties = declaration.properties as StyleProperty[]
            const index = this.styles.findIndex(style => normalizeName(style.name) === normalizeName(declaration.name))
            const known = this.styles[index]

            // Declared again where it may be (the project's definitions, the text it is replaced from): same identifier, new properties.
            if (known === undefined) {
                this.styles.push({ id: environment.createId(), name: declaration.name, properties })
            } else {
                this.styles[index] = { id: known.id, name: declaration.name, properties }
            }
        }
    }

    idOf(name: string): string {
        const style = this.styles.find(candidate => normalizeName(candidate.name) === normalizeName(name))

        if (style !== undefined) {
            return style.id
        }
        const property = readStyleProperty(name)

        if (property === null) {
            // A class of the project's CSS is a style of its own, drawn by the CSS alone.
            if (this.cssClasses.has(styleClassName(name))) {
                const drawnByCss: TextStyle = { id: this.environment.createId(), name, properties: [], implicit: true }

                this.styles.push(drawnByCss)
                return drawnByCss.id
            }
            throw new Error(`Unknown style "${name}": check the import with checkReferences before storing it`)
        }
        const created: TextStyle = { id: this.environment.createId(), name: property, properties: [property], implicit: true }

        this.styles.push(created)
        return created.id
    }

    all(): TextStyle[] {
        return this.styles
    }
}
