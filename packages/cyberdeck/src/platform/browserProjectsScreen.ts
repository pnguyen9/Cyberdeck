import type { ProjectsScreen } from '../projects/useProjectsScreen'

/** The buttons of the projects screen the focus goes back to, once the view has drawn them. */
export interface ProjectsScreenElements {
    openMine: () => HTMLElement | undefined
    sampleStart: (sampleId: string) => HTMLElement | undefined
}

/** The projects screen as the browser draws it, over the view's elements. */
export function createBrowserProjectsScreen(elements: ProjectsScreenElements): ProjectsScreen {
    return {
        focusOpenMine: () => elements.openMine()?.focus(),
        focusSampleStart: sampleId => elements.sampleStart(sampleId)?.focus(),
    }
}
