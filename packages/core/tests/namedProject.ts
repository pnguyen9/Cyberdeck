import { createProject, type ProjectDocument } from '../src/index'

/** A project naming one or two of everything, by readable identifiers, for tests that describe or index nodes. */
export function namedProject(): ProjectDocument {
    const project = createProject({ name: 'Game', locale: 'en' }, { createId: () => 'project', now: () => '2026-01-01T00:00:00.000Z' })

    return {
        ...project,
        decisions: [
            { id: 'mood', name: 'Mood', multiple: false, values: [{ id: 'calm', name: 'calm' }, { id: 'angry', name: 'angry' }] },
            { id: 'clues', name: 'Clues', multiple: true, values: [{ id: 'key', name: 'Key' }, { id: 'letter', name: 'Letter' }] },
        ],
        counters: [
            { id: 'trust', name: 'Trust', initial: 2 },
            { id: 'money', name: 'Money', initial: 0, decimals: 2 },
            { id: 'cell', name: 'Cell', initial: 0 },
        ],
        lists: [{ id: 'board', name: 'Board', initial: [] }],
        askedNames: [{ id: 'hero', name: 'Hero', defaultName: 'Alex' }],
        endings: [{ id: 'empty', name: 'The Empty Room' }],
        memories: [{ id: 'kept', name: 'Kept' }],
        styles: [{ id: 'whisper', name: 'Whisper', properties: ['italic'] }],
        characters: [{ id: 'marie', name: 'Marie', expressions: [{ id: 'happy', name: 'happy', assetId: null }], drawnFacing: null }],
        backgrounds: [{ id: 'roof', name: 'Rooftop', assetId: null }],
        music: [{ id: 'theme', name: 'Theme', assetId: null }],
        sounds: [{ id: 'door', name: 'Door', assetId: null }],
        illustrations: [{ id: 'kiss', name: 'Kiss', assetId: null }],
        videos: [{ id: 'intro', name: 'Intro', assetId: null }],
    }
}
