import type { LeftOutReason } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'

/** Why a part of the CSS is left out, in the editor's language. */
export function cssReasonText(why: LeftOutReason, locale: Locale): string {
    return locale === 'fr' ? frenchReason(why) : englishReason(why)
}

function englishReason(why: LeftOutReason): string {
    switch (why.code) {
        case 'keyframesName':
            return 'a keyframes name is letters, digits, hyphens and underscores'
        case 'keyframeStep':
            return 'a keyframe is from, to or a percentage'
        case 'classNamesOnly':
            return 'only class names are styled here: .ghost, or .ghost, .whisper'
        case 'notARule':
            return 'not a rule: a class name, then its properties in braces'
        case 'braceNotClosed':
            return 'a brace is never closed'
        case 'nameAndValue':
            return 'a property is written name: value'
        case 'notHowTextLooks':
            return 'not a property of how text looks'
        case 'loadsOrComputes':
            return 'nothing may be loaded or computed: no url(), var(), attr(), @, \\ or quotes but around font names'
        case 'inlineOnly':
            return 'text stays in its line: display is inline or inline-block'
        case 'fontSize':
            return `font-size in em or %, at most ${String(why.maximum)}em, for the text to fit the box`
        case 'spacingUnit':
            return `${why.property} in em or px, for the pages to be cut to fit`
        case 'edgeSize':
            return `${why.edge} in em or px, at most ${String(why.maximum)}em, for the text to fit its line`
    }
}

function frenchReason(why: LeftOutReason): string {
    switch (why.code) {
        case 'keyframesName':
            return 'un nom de keyframes ne contient que des lettres, des chiffres, des tirets et des tirets bas'
        case 'keyframeStep':
            return 'une étape de keyframes s’écrit from, to ou en pourcentage'
        case 'classNamesOnly':
            return 'seuls des noms de classe sont acceptés ici\u00a0: .ghost, ou .ghost, .whisper'
        case 'notARule':
            return 'ce n’est pas une règle\u00a0: il faut un nom de classe, puis ses propriétés entre accolades'
        case 'braceNotClosed':
            return 'une accolade n’est jamais fermée'
        case 'nameAndValue':
            return 'une propriété s’écrit nom: valeur'
        case 'notHowTextLooks':
            return 'cette propriété ne concerne pas l’apparence du texte'
        case 'loadsOrComputes':
            return 'rien ne peut être chargé ni calculé\u00a0: pas de url(), var(), attr(), @, \\ ni de guillemets, sauf autour des noms de police'
        case 'inlineOnly':
            return 'le texte doit rester dans sa ligne\u00a0: display vaut inline ou inline-block'
        case 'fontSize':
            return `font-size en em ou en %, ${String(why.maximum)}em au plus, pour que le texte tienne dans la zone de texte`
        case 'spacingUnit':
            return `${why.property} en em ou en px, pour que les pages soient découpées à la bonne longueur`
        case 'edgeSize':
            return `${why.edge === 'borders' ? 'bordures' : 'padding'} en em ou en px, ${String(why.maximum)}em au plus, pour que le texte tienne dans sa ligne`
    }
}
