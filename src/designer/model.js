// The project: plain data, that's never changed in place. What's in the files that were imported is
// kept apart, in assets.js, as it's big and doesn't change.
import { propOf, schemaOf } from './schema';

// (2 has controls that the first designer doesn't know)
export const VERSION = 2;
export const FONT_ID = 1;
export const emptyProject = () => ({
    version: VERSION, name: "my_ui", nextId: 10,
    display: { width: 320, height: 240, format: "rgb16", endian: "big", palette: [], custom: { on: false, pixel: "", palette: "", instance: "", include: "" } },
    target: { id: "desktop", options: {} },
    assets: [{ id: FONT_ID, name: "poppins", kind: "font", format: "ttf", file: "Poppins-Latin.ttf" }],
    themes: [],
    screens: [makeScreen(2, "main_screen")],
});
export const makeScreen = (id, name) => ({ id, type: "panel", name, theme: 0, visible: true, enabled: true, bounds: { x: 0, y: 0, w: 0, h: 0 }, props: { background: "#101216ff" }, events: {}, children: [] });

// ---- names, as they're identifiers in C++ ----
const RESERVED = new Set(("alignas alignof and and_eq asm auto bitand bitor bool break case catch char char16_t char32_t class compl const constexpr const_cast continue decltype default delete do double "
    + "dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register "
    + "reinterpret_cast return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void "
    + "volatile wchar_t while xor xor_eq main setup loop Arduino uix gfx ui std pixel_type palette_type display_type surface_type palette width height initialize show showing INPUT OUTPUT HIGH LOW "
    // what C's own headers have in the global namespace, where a font or an icon is too
    + "abs access atoi bind bsearch ceil clock close connect cos dup erf exit exp fabs fork free gamma getenv index j0 j1 jn labs link listen lcd log malloc open pause pipe pow printf puts qsort raise rand read recv "
    + "remove rename rindex round select send shutdown signal sin sleep socket sqrt stderr stdin stdout strdup sync system tan time tolower toupper truncate unlink wait write y0 y1 yn").split(" "));
export const nameError = (project, name, id) => {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) return "Use letters, digits and underscores, and begin with a letter";
    if (RESERVED.has(name) || name.includes("__")) return `C++ or uix uses "${name}" already`;
    if (allNames(project, id).has(name.toLowerCase())) return `Something else is called "${name}"`;
    return undefined;
};
// (in small letters, as an asset's name is a file's too, and Windows takes Bell.cpp and bell.cpp for the same one)
const allNames = (project, except) => {
    const names = new Set();
    walk(project, (n) => {
        if (n.id !== except) names.add(n.name.toLowerCase());
        if (n.props.group) names.add(n.props.group.toLowerCase());
    });
    for (const list of [project.assets, project.themes]) for (const x of list) if (x.id !== except) names.add(x.name.toLowerCase());
    return names;
};
export const toName = (text) => {
    let s = text.normalize("NFKD").replace(/[^\w]+/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
    if (!s || !/^[a-z]/.test(s)) s = `item_${s}`;
    return s.slice(0, 48).replace(/_+$/, "");
};
export const freeName = (project, wanted) => {
    const names = allNames(project);
    let base = wanted.replace(/\d+$/, "") || wanted;
    if (!names.has(wanted.toLowerCase()) && !RESERVED.has(wanted)) return wanted;
    for (let i = 1; ; ++i) if (!names.has((base + i).toLowerCase())) return base + i;
};
// What a control's called to begin with: button1, button2...
export const controlName = (project, type) => {
    const base = schemaOf({ type }).base ?? type, names = allNames(project);
    for (let i = 1; ; ++i) if (!names.has(base + i)) return base + i;
};

// ---- the tree ----
export const walk = (project, visit) => {
    const go = (node, parent, screen) => {
        visit(node, parent, screen);
        for (const c of node.children) go(c, node, screen);
    };
    for (const s of project.screens) go(s, null, s);
};
export const findNode = (project, id) => {
    let found;
    walk(project, (node, parent, screen) => { if (node.id === id) found = { node, parent, screen }; });
    return found;
};
export const mapNode = (node, id, change) => {
    if (node.id === id) return change(node);
    let changed = false;
    const children = node.children.map((c) => {
        const n = mapNode(c, id, change);
        changed ||= n !== c;
        return n;
    });
    return changed ? { ...node, children } : node;
};
export const updateNode = (project, id, change) => ({ ...project, screens: project.screens.map((s) => mapNode(s, id, change)) });
export const updateNodes = (project, ids, change) => ids.reduce((p, id) => updateNode(p, id, change), project);
export const removeNodes = (project, ids) => {
    const gone = new Set(ids);
    const strip = (node) => ({ ...node, children: node.children.filter((c) => !gone.has(c.id)).map(strip) });
    return { ...project, screens: project.screens.map(strip) };
};
// The ones that aren't in another that's selected too
export const topmost = (project, ids) => {
    const set = new Set(ids), result = [];
    walk(project, (node, parent) => {
        if (!set.has(node.id)) return;
        for (let p = parent; p; p = findNode(project, p.id).parent) if (set.has(p.id)) return;
        result.push(node.id);
    });
    return result;
};
// where a control is on the screen. scrolls has how far each scroll panel is scrolled
export const absolute = (project, id, scrolls = {}) => {
    const chain = [];
    for (let at = findNode(project, id); at?.parent; at = findNode(project, at.parent.id)) chain.push(at);
    if (!chain.length) return { x: 0, y: 0, w: project.display.width, h: project.display.height };
    const { w, h } = chain[0].node.bounds;
    let x = 0, y = 0;
    for (const { node, parent } of chain) {
        const s = scrolls[parent.id];
        x += node.bounds.x - (s?.x ?? 0);
        y += node.bounds.y - (s?.y ?? 0);
    }
    return { x, y, w, h };
};
export const makeNode = (project, type, bounds, parentId) => {
    const schema = schemaOf({ type }), name = controlName(project, type), props = {};
    for (const [k, v] of Object.entries(schema.start ?? {})) props[k] = v === "$name" ? name : structuredClone(v);
    if (schema.props.some((p) => p.n === "font")) props.font = project.assets.find((a) => a.kind === "font")?.id ?? 0;
    const parent = findNode(project, parentId)?.node;
    // (with the ones that are there already, or else the first of some more)
    if (type === "radio_button") props.group = parent?.children.find((c) => c.type === type && c.props.group)?.props.group ?? freeName(project, "options1");
    if (type === "tile" && parent) props.place = freePlace(parent);
    const node = { id: project.nextId, type, name, theme: 0, visible: true, enabled: true, bounds: { x: 0, y: 0, w: schema.size[0], h: schema.size[1], ...bounds }, props, events: {}, children: [] };
    if (!schema.pages) return node;
    // two pages to begin with. They're made in a copy of the project, for their names and ids
    let p = addNode(project, project.screens[0].id, node);
    for (let i = 0; i < 2; ++i) p = addNode(p, node.id, makeNode(p, schema.pages, {}, node.id));
    return findNode(p, node.id).node;
};
const lastId = (node) => Math.max(node.id, ...node.children.map(lastId));
export const addNode = (project, parentId, node) => ({ ...updateNode(project, parentId, (p) => ({ ...p, children: [...p.children, node] })), nextId: Math.max(project.nextId, lastId(node) + 1) });

// ---- pages, and what opens over a screen ----
// the next column of a tile view's top row that has nothing in it
const freePlace = (view) => {
    for (let column = 0; ; ++column) if (!view.children.some((c) => { const [x, y] = propOf(c, "place"); return x === column && y === 0; })) return [column, 0];
};
export const canHold = (project, parent, type) => {
    const { inside, over } = schemaOf({ type }), schema = schemaOf(parent);
    if (over) return project.screens.some((s) => s.id === parent.id);
    return schema.pages ? schema.pages === type : !inside && !!schema.container;
};
// Which page of a view is being looked at. pages has the ones that were gone to, by the view's id
export const pageShown = (view, pages = {}) => view.children.find((c) => c.id === pages[view.id]) ?? view.children[propOf(view, "page")] ?? view.children[0];
// Where a control of some type goes, if it's put in something: in that, or in the nearest thing around
// it that can hold one. undefined if there's nothing
export const holderFor = (project, id, type, pages) => {
    for (let at = findNode(project, id); at; at = at.parent && findNode(project, at.parent.id)) {
        if (canHold(project, at.node, type)) return at.node.id;
        const page = schemaOf(at.node).pages && pageShown(at.node, pages);
        if (page && canHold(project, page, type)) return page.id;
    }
    return undefined;
};
// whether all the pages that it's in are the ones that are being looked at
export const isShowing = (project, id, pages) => {
    for (let at = findNode(project, id); at?.parent; at = findNode(project, at.parent.id)) if (schemaOf(at.parent).pages && pageShown(at.parent, pages) !== at.node) return false;
    return true;
};
// pages, but with the ones that these are in
export const showing = (project, ids, pages) => {
    let next = pages;
    for (const id of ids) for (let at = findNode(project, id); at?.parent; at = findNode(project, at.parent.id)) {
        if (schemaOf(at.parent).pages && pageShown(at.parent, next) !== at.node) next = { ...next, [at.parent.id]: at.node.id };
    }
    return next;
};
// where a view's pages are in it. (It's how uix works it out)
export const pageArea = (view) => {
    const { w, h } = view.bounds;
    if (view.type !== "tab_view") return { x: 0, y: 0, w, h };
    const high = Math.min(h, propOf(view, "bar_height") || Math.floor(propOf(view, "font_size") * 9 / 4));
    return { x: 0, y: propOf(view, "at_bottom") ? 0 : high, w, h: h - high };
};
// Gives the pages their size, and whatever's over a screen the display's. It's done after each change
export const layout = (project) => {
    const { width, height } = project.display;
    const fit = (node, b) => b && Object.keys(b).some((k) => b[k] !== node.bounds[k]) ? { ...node, bounds: b } : node;
    const go = (node) => {
        const area = schemaOf(node).pages && pageArea(node);
        const children = node.children.map((c) => go(fit(c, schemaOf(c).over ? { x: 0, y: 0, w: width, h: height } : area)));
        return children.some((c, i) => c !== node.children[i]) ? { ...node, children } : node;
    };
    const screens = project.screens.map(go);
    return screens.some((s, i) => s !== project.screens[i]) ? { ...project, screens } : project;
};
export const addPage = (project, viewId) => {
    const page = makeNode(project, schemaOf(findNode(project, viewId).node).pages, {}, viewId);
    return { project: addNode(project, viewId, page), id: page.id };
};
// Moves something among what it's with: a page, and its tab
export const shift = (project, id, by) => {
    const { node, parent } = findNode(project, id), at = parent.children.indexOf(node), children = parent.children.toSpliced(at, 1);
    children.splice(Math.max(0, at + by), 0, node);
    return updateNode(project, parent.id, (p) => ({ ...p, children }));
};
// ---- radio groups, which are only names ----
export const radioGroups = (project) => {
    const groups = new Map();
    walk(project, (n) => { if (n.type === "radio_button" && n.props.group) groups.set(n.props.group, [...groups.get(n.props.group) ?? [], n]); });
    return groups;
};
// chooses a button, and so none of the others in its group
export const chooseRadio = (project, id) => {
    const { group } = findNode(project, id).node.props;
    const others = group ? radioGroups(project).get(group).filter((n) => n.id !== id && n.props.value).map((n) => n.id) : [];
    return updateNode(updateNodes(project, others, (n) => ({ ...n, props: { ...n.props, value: false } })), id, (n) => ({ ...n, props: { ...n.props, value: true } }));
};
// a copy with names and ids of its own
export const cloneInto = (project, parentId, source, dx = 0, dy = 0) => {
    let p = project;
    const copies = new Map(), groups = new Map();
    const copy = (node, into, x, y) => {
        const { children, ...rest } = structuredClone(node);
        const taken = allNames(p).has(node.name.toLowerCase());
        const made = { ...rest, id: p.nextId, name: taken ? controlName(p, node.type) : node.name, bounds: { ...node.bounds, x: node.bounds.x + x, y: node.bounds.y + y }, children: [] };
        const { group } = made.props;
        // (the buttons in a panel that's copied are a group of their own. One by itself joins the others)
        if (group && into !== parentId) {
            if (!groups.has(group)) groups.set(group, freeName(p, group));
            made.props.group = groups.get(group);
        } else if (group) made.props.value = false;
        const holder = findNode(p, into).node;
        if (made.type === "tile" && holder.children.some((c) => String(propOf(c, "place")) === String(propOf(made, "place")))) made.props.place = freePlace(holder);
        p = addNode(p, into, made);
        copies.set(node.id, made.id);
        for (const c of children) copy(c, made.id, 0, 0);
        return made.id;
    };
    const top = source.map((n) => copy(n, parentId, dx, dy));
    // what referred to something that was copied too is for the copy
    for (const id of copies.values()) p = updateNode(p, id, (n) => copies.has(n.props.target) ? { ...n, props: { ...n.props, target: copies.get(n.props.target) } } : n);
    return { project: p, ids: top };
};
// Deletes controls, and what refers to them
export const deleteNodes = (project, ids) => {
    const gone = [];
    for (const id of ids) walk({ screens: [findNode(project, id).node] }, (n) => gone.push(n.id));
    return gone.reduce((p, id) => forget(forget(p, "open", id), "control", id), removeNodes(project, ids));
};
// takes away what refers to something that's being deleted
export const forget = (project, kind, id) => {
    const clean = (node) => {
        const props = { ...node.props };
        for (const p of schemaOf(node).props) if (p.k === kind && props[p.n] === id) props[p.n] = 0;
        // (screen is where an event goes to, and open is the message box that it opens)
        const events = Object.fromEntries(Object.entries(node.events).map(([k, e]) => [k, (kind === "screen" || kind === "open") && e[kind] === id ? { ...e, [kind]: 0 } : e]));
        return { ...node, theme: kind === "theme" && node.theme === id ? 0 : node.theme, props, events, children: node.children.map(clean) };
    };
    return { ...project, screens: project.screens.map(clean) };
};
