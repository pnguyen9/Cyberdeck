import type { ProjectsScreen, ProjectsScreenElements } from '../projects/useProjectsScreen'

/** The projects screen as the browser draws it, over the view's elements. */
export function createBrowserProjectsScreen(elements: ProjectsScreenElements): ProjectsScreen {
    return {
        focusOpenMine: () => elements.openMine()?.focus(),
        focusSampleStart: sampleId => elements.sampleStart(sampleId)?.focus(),
    }
}
