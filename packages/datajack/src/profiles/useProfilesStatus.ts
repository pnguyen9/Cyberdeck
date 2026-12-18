import { computed, shallowRef } from 'vue'
import { nameHolder, profileNameProblem } from '../../shared/profileNames'
import type { Messages } from '../i18n/messages'
import { describeProfilesProblem, describeProfilesReport } from '../i18n/profileSentences'
import type { ProfilesProblem, ProfilesReport } from '../model/profileReports'
import { SaveFolderTakenError } from '../model/profileStore'

export interface ProfilesStatusDependencies {
    messages: () => Messages['profile']
    describeError: (error: unknown) => string
}

/**
 * How the profiles screen's last change went, kept as codes and said in the current language: the
 * problem shown as an error, or the report shown as a message.
 */
export function useProfilesStatus(dependencies: ProfilesStatusDependencies) {
    const { messages, describeError } = dependencies
    const problem = shallowRef<ProfilesProblem | null>(null)
    const lastReport = shallowRef<ProfilesReport | null>(null)
    const errorMessage = computed(() => problem.value === null ? null : describeProfilesProblem(messages(), problem.value, describeError))
    const message = computed(() => lastReport.value === null ? null : describeProfilesReport(messages(), lastReport.value))

    const fail = (shown: ProfilesProblem) => void (problem.value = shown)
    const tell = (shown: ProfilesReport) => void (lastReport.value = shown)

    /** Says what went wrong: a folder the desktop refused by its code, any other error by `describeError`. */
    const report = (error: unknown) => void (problem.value = error instanceof SaveFolderTakenError ? { kind: 'folderTaken' } : { kind: 'failed', error })

    function clearMessages() {
        problem.value = null
        lastReport.value = null
    }

    /** Runs a change, showing the player its error. */
    async function attempt(change: () => Promise<void>) {
        clearMessages()

        try {
            await change()
        } catch (error) {
            report(error)
        }
    }

    /**
     * Refuses by its code a name the store would refuse in English: blank, too long or taken, a taken
     * name told as the profile holding it writes it. True when refused. The folder is the store's to
     * refuse, as only the desktop compares folders.
     */
    function refusesName(name: string, otherNames: readonly string[]): boolean {
        const refusal = profileNameProblem(name, otherNames)

        if (refusal !== null) {
            fail({ kind: 'nameRefused', problem: refusal, name: nameHolder(name, otherNames) ?? name.trim() })
        }
        return refusal !== null
    }

    /** A name refused is out of date once the player types again: its refusal goes, any other problem stays. */
    function nameEdited() {
        if (problem.value?.kind === 'nameRefused') {
            problem.value = null
        }
    }

    return { errorMessage, message, fail, tell, report, clearMessages, attempt, refusesName, nameEdited }
}

/** What the profiles screen's flows report through. */
export type ProfilesStatus = ReturnType<typeof useProfilesStatus>
