import { createRenderer, type App, type Component, type Plugin } from 'vue'

/** A node of the renderer below: nothing is drawn, the tree is only kept. */
interface FakeNode {
    children: FakeNode[]
    parent: FakeNode | null
}

const emptyNode = (): FakeNode => ({ children: [], parent: null })

/** Mounts components without a page: presenters run as in a component, their lifecycle hooks included. */
const renderer = createRenderer<FakeNode, FakeNode>({
    createElement: emptyNode,
    createText: emptyNode,
    createComment: emptyNode,
    setText: () => {},
    setElementText: () => {},
    patchProp: () => {},
    insert: (child, parent) => {
        child.parent = parent
        parent.children.push(child)
    },
    remove: (child) => {
        child.parent?.children.splice(child.parent.children.indexOf(child), 1)
        child.parent = null
    },
    parentNode: (node) => node.parent,
    nextSibling: () => null,
})

const mounted: App[] = []

/** Mounts `root`, in an application using `plugins`, until `unmountAll`. */
export function mountWithoutPage(root: Component, ...plugins: Plugin[]): App {
    const app = renderer.createApp(root)

    plugins.forEach(plugin => app.use(plugin))
    app.mount(emptyNode())
    mounted.push(app)
    return app
}

/** Unmounts every application `mountWithoutPage` mounted. */
export function unmountAll() {
    mounted.splice(0).forEach(app => app.unmount())
}
