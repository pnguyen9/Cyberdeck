// A dungeon in the editor: the walk's card in the storyboard draws the dungeon at a size its letters read at (its
// marks as letters, its way out lit, its start outlined), the panel giving the walk's line once, the Graph forks the
// walk into its ways out and links it to the scene a mark plays, the Index lists the dungeon with its marks and the
// uses they make, and Cast & files lists the view drawn for it.
import { createProjectWithStory, openChapterBoard, pause } from './harness.mjs'

const STORY = `[dungeon: Cellar]
# # # # # #
# S . + R #
# # D # # #
[end]
[at R: play Rats, once]
[at D: way out = Drain]
[view: Cellar 2,2 facing east = cellar-corridor]
# Chapter
[walk: Cellar from S facing east]
Out by the {Cellar}.
# Scene: Rats
Rats in the wax.`

async function theWalkCard(page) {
    await openChapterBoard(page)
    await page.waitFor('.grid .element.walk')
    await pause(300)
    page.check(
        'the walk is a card holding its dungeon drawn small, named for screen readers',
        await page.evaluate(`(() => {
      const card = document.querySelector('.grid .element.walk')
      return [card.querySelector('.walk-heading').textContent.replace(/\\s+/g, ' ').trim(), card.querySelector('.walk-map').getAttribute('aria-label')]
    })()`),
        ['⚑ walk: Cellar from S facing east', 'Map of Cellar'],
    )
    page.check(
        'its squares: the start outlined, the floor, a door, the mark by its letter, the way out lit',
        await page.evaluate(`[...document.querySelectorAll('.grid .element.walk .walk-map .square')]
      .map(square => [[...square.classList].filter(name => name !== 'square').join(' '), square.textContent.trim()].join(':'))`),
        ['mark start:S', 'floor:', 'door:', 'mark:R', 'wayOut:D'],
    )
    page.check(
        'each square is drawn at least 16 pixels wide',
        await page.evaluate(`document.querySelector('.grid .element.walk .walk-map .square rect').getBoundingClientRect().width >= 16`),
        true,
    )
    await page.evaluate(`document.querySelector('.grid .element.walk').click()`)
    await pause(300)
    page.check(
        'the panel gives the walk\'s line once',
        await page.evaluate(`[...document.querySelectorAll('.inspector p.muted')].map(line => line.textContent.trim()).at(0)`),
        'walk: Cellar from S facing east',
    )
    await page.screenshot('storyboard-walk')
}

async function theGraph(page) {
    await page.clickButton('Graph', '.view-switch .button')
    await page.waitFor('.graph-view')
    await pause(400)
    page.check(
        'the Graph draws the walk forking into its way out',
        await page.evaluate(`[...document.querySelectorAll('.graph .box')]
      .filter(box => box.classList.contains('walk') || box.classList.contains('wayOut'))
      .map(box => box.querySelector('.label').textContent)`),
        ['Walk: Cellar', 'way out = Drain'],
    )
    page.check(
        'and links it to the scene its mark plays',
        await page.evaluate(`document.querySelectorAll('.graph .edge.play').length`),
        1,
    )
    await page.screenshot('graph-walk')
}

async function theIndex(page) {
    await page.clickButton('Index', '.tab')
    await page.waitFor('.index')
    await page.setValue('.index .filter input', 'Cellar')
    await pause(300)
    await page.evaluate(`[...document.querySelectorAll('.name-header')]
    .find(header => header.closest('.names')?.querySelector('.section-title')?.textContent.startsWith('Dungeons'))?.click()`)
    await pause(300)
    page.check(
        'the Index lists the dungeon with its marks',
        await page.evaluate(`[...document.querySelectorAll('.name-entry.open .marks li')]
      .map(mark => [...mark.children].map(part => part.textContent.trim()).join(' '))`),
        ['R play Rats, once', 'D way out = Drain'],
    )
    page.check(
        'and where it is walked',
        await page.evaluate(`[...document.querySelectorAll('.name-entry.open .use-role')].map(role => role.textContent.trim()).at(-1)`),
        'walked',
    )
    await page.screenshot('index-dungeon')
}

async function theCast(page) {
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone')
    await pause(300)
    page.check(
        'Cast & files lists the view drawn for the dungeon, where it is seen from',
        await page.evaluate(`(() => {
      const section = [...document.querySelectorAll('.cast-section')]
        .find(candidate => candidate.querySelector('.section-title')?.textContent.trim().startsWith('Dungeons'))
      return [section?.querySelector('.section-title').textContent.replace(/\\s+/g, ' ').trim(),
        [...section?.querySelectorAll('.entry') ?? []]
          .map(entry => [...entry.children].map(part => part.textContent.trim()).filter(text => text !== '').join(' '))]
    })()`),
        ['Dungeons · 1 · 1 without a file', ['cellar-corridor View from 2,2, facing east no file']],
    )
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Cellar', STORY)
    page.check('the story imports without problems', await page.evaluate(`document.querySelectorAll('.import .problems li').length`), 0)
    await theWalkCard(page)
    await theGraph(page)
    await theIndex(page)
    await theCast(page)
}
