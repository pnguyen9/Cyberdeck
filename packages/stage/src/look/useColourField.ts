import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { typedColour } from './appLook'

export interface ColourField {
    /** What the typed field shows: the colour, or what is being typed. */
    typed: Ref<string>
    /** What is typed is a colour, `#rrggbb`. */
    isValid: ComputedRef<boolean>
    /** A colour picked from the system's picker. */
    pick: (value: string) => void
    /** What is typed takes the colour's place as soon as it is one. */
    type: (value: string) => void
    /** Leaving the field shows the colour again, whatever was typed. */
    leave: () => void
}

/** A colour picked or typed as `#rrggbb`: what is typed is kept apart until it makes a colour. */
export function useColourField(colour: Ref<string>): ColourField {
    const typed = ref(colour.value)

    watch(colour, value => {
        typed.value = value
    })
    /** The colour typed, null while what is typed is none. */
    const colourTyped = computed(() => typedColour(typed.value))

    return {
        typed,
        isValid: computed(() => colourTyped.value !== null),
        pick: value => {
            colour.value = value
        },
        type: value => {
            typed.value = value

            if (colourTyped.value !== null) {
                colour.value = colourTyped.value
            }
        },
        leave: () => {
            typed.value = colour.value
        },
    }
}
