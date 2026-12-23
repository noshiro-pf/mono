<!-- cspell:ignore nifmgpafbfpgpcijgmfpcoonjbalbkhf -->

# Split View

A Chrome extension that splits one tab into a grid of web pages. Chrome's own
split view puts two pages side by side; this one divides a single tab into as
many panes as you like, in any arrangement, and remembers the layout and the
addresses for next time.

![Four pages in one tab, in a 2×2 grid](./docs/screenshots/1-grid.png)

## What it is for

Reading the documentation beside the code review beside the log. Keeping a
dashboard, a chat and a ticket in view at once without arranging four windows
by hand. Comparing the same page in two environments. Anything where you would
otherwise be switching tabs back and forth — put the pages side by side in one
tab, and keep that arrangement for the next time.

- **As many panes as you like.** Start from a preset — columns, rows, a 2×2 or
  2×3 grid, one large pane beside two small ones — and split any pane again,
  to the right or downwards, as often as you want. Drag a divider to change the
  sizes.
- **Every pane is a real page.** It has its own address bar, back and forward
  buttons, reload, and its own history. Links work, and the page stays live
  while you look at the one beside it.
- **It is all still there tomorrow.** The layout, and the page each pane had
  navigated to, are saved as you go: reload the tab, restart the browser, or
  reopen a closed tab and everything comes back where it was.
- **Nothing leaves your computer.** No account, no server, no analytics — the
  layouts live in the browser's own extension storage. See the
  [privacy policy](./docs/privacy-policy.md).

## Install

It is installed from source, as an unpacked extension. You need
[Git](https://git-scm.com/), [Node.js](https://nodejs.org/) and
[pnpm](https://pnpm.io/installation) — `npm install --global corepack` and then
`corepack enable` gives you the pnpm version the repository pins.

1. Build it:

    ```sh
    git clone --depth 1 https://github.com/noshiro-pf/mono.git
    cd mono
    pnpm install
    pnpm --filter-prod 'split-view-extension...' run build
    ```

    This builds the extension and the few libraries it uses — under a minute —
    into `apps/split-view-extension/dist`.

2. Open `chrome://extensions`, turn on **Developer mode** (top right), click
   **Load unpacked**, and choose `apps/split-view-extension/dist`.
3. Pin the extension to the toolbar and click it. That opens a split view — or
   brings you back to the one you already have open.

To update later: `git pull`, run the last two commands of step 1 again, and
press the reload button on the extension's card in `chrome://extensions`. Your
split views are kept, but Chrome closes their tabs when it reloads or updates an
extension; click the toolbar button and every one of them opens again, each in
a tab of its own.

## Using it

| to                                   | do this                                                                          |
| :----------------------------------- | :------------------------------------------------------------------------------- |
| open a page in a pane                | type an address (or a search) into the pane's address bar and press Enter        |
| change the whole layout              | a preset in the top bar — `2 cols`, `2×2`, `L1+R2`, …                            |
| split a pane / close it              | the split buttons in the pane's toolbar / `✕`                                    |
| resize                               | drag a divider                                                                   |
| move a pane                          | drag the grip at the left of its toolbar (`Escape` cancels)                      |
| zoom one pane                        | `−` / `+` in its toolbar, or `Ctrl` + wheel over it                              |
| reload one pane                      | its reload button, or `Ctrl+R` / `F5` with the focus in it                       |
| add a split view (in a new tab)      | `＋` at the top left                                                             |
| open one from a link                 | `split.html?layout=r70pp&url=…&url=…` — see [Open from a URL](#open-from-a-url)  |
| open a GitHub pull request in one    | **⧉ Split view** on its page, with [GitHub View Defaults](#github-pull-requests) |
| open a link beside this page         | **Open in a split …** in its context menu — see [below](#from-the-context-menu)  |
| move this tab into a split view      | **Reopen in Split View** in its context menu or the toolbar button's             |
| switch split views in this tab       | the select at the top left, or `Alt+1` … `Alt+9`                                 |
| rename, reorder, delete, back up     | **Edit** — with **Export** / **Import** for the whole list as one JSON file      |
| reopen everything after an update    | the toolbar button, while no split view is open — or **Edit** → **↗ Open all**   |
| get out of a pane that will not work | its "open in a new tab" button                                                   |

On a narrow pane, the less common buttons move into its `⋯` menu.

### Zoom one pane, not the whole tab

![The bottom-left pane zoomed out to 75%, the others at 100%](./docs/screenshots/2-zoom.png)

A site laid out for a wide window fits a narrow pane, and a small one can be
made readable — something a browser window cannot do to a quarter of itself.
The zoom is saved with the layout.

### Rearrange without reloading

![A pane being dragged onto another, with "Swap" shown on the target](./docs/screenshots/3-move.png)

Drop a pane on the middle of another to swap the two, or on an edge to take
that side of it. The page is not reloaded, so it keeps its scroll position, its
history and whatever you had typed into it.

### Keep several split views

![The Edit popover open over the list of saved split views](./docs/screenshots/4-saved.png)

One set of panes for writing, another for monitoring, another for a project you
come back to once a week. The number in front of each name is its `Alt` shortcut
and the number on the tab's icon, so reorder the list to give the ones you use
most the shortest reach. The tab's title is that number and the title of the
page in the top-left pane, so a tab strip of split views reads like one of
ordinary tabs; the name stands in while that pane has no page. **↗ Open all**
puts every saved split view in a tab of its own, leaving the ones already open
alone, and a split view that was in a pinned tab comes back pinned. The toolbar
button does the same when no split view is open at all — which is what an
update of the extension, or a restart that did not restore the tabs, leaves —
and brings the one you looked at last to the front.

### Open from a URL

The address bar always holds a link to what is on screen: which saved split
view the tab shows, the layout, the address of every pane and the zoom of any
pane that is zoomed. Bookmark it, or write one by hand and open it — a URL that
describes a split view opens it, and adds it to the list if it names none.

```text
chrome-extension://nifmgpafbfpgpcijgmfpcoonjbalbkhf/split.html
    ?layout=r737fpp
    &url=https://github.com/noshiro-pf/mono/pull/2052/files
    &url=https://github.com/noshiro-pf/mono/pull/2052
    &zoom=0.67
    &zoom=0.75
```

That is a pull request's diff, 737px wide at 67%, beside its conversation at 75%
in the rest of the page. The id in the host part is the one an unpacked build
has wherever it is loaded from; a build installed from the store has an id of
its own (see
[`docs/how-it-works.md`](./docs/how-it-works.md#the-list-and-what-it-is-keyed-to)).

| parameter | means                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| :-------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout`  | the arrangement: `p` is a pane, `r` puts the next two things side by side and `c` stacks them, each followed by the first one's share in percent when it is not 50 — or by a whole number of pixels and `f` or `s`, to hold the first or the second one at that size and give the other the rest. `rcppcpp` is a 2×2 grid, `rpcpp` one pane beside two stacked, `r737fpp` a 737px column beside a pane. A preset's name (`grid-2x2`, `columns-3`, …) works too. Left out, the addresses go side by side |
| `url`     | one per pane, in the order the layout names them — down each column, then rightwards. Written as in the address bar, so `github.com/…` works, and escaped as any query value is (`encodeURIComponent`), so an address with a query or a fragment of its own comes through whole. A pane with none stays empty                                                                                                                                                                                           |
| `zoom`    | one per pane, `0.5` to `2`. Left out, 100%                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `sandbox` | one per pane, `0` to turn that pane's sandbox off (the padlock). Left out, on                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `name`    | what to call the split view, when this URL is what adds it to the list                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `title`   | what to call the tab, `#2071 Fix the thing` say. Saved with the view. Left out, the tab follows the top-left pane                                                                                                                                                                                                                                                                                                                                                                                       |
| `ws`      | which saved split view to show. Alone, it opens what is saved; with the parameters above, what they describe is shown and saved under that id                                                                                                                                                                                                                                                                                                                                                           |

So a link with `ws=pr-review` and the parameters above reuses one saved split
view for every pull request you open this way, and a link without `ws` adds a
split view each time. A bookmark taken from the address bar carries the view as
it was when bookmarked; to bookmark a saved split view as it is now, keep only
its `ws`.

Only the address bar, a bookmark, another extension, or a page listed in the
manifest's `web_accessible_resources` can open a `chrome-extension://` URL.
A build from source lists one origin, `https://noshiro-pf.github.io`, for the
[PR Manager](../pr-manager/docs/design.md#opening-a-pull-request-in-a-split-view)'s
split view links; Chrome reads the list by origin, so that is every app
published there. `pnpm run build:dev` adds the PR Manager's dev server on
`localhost` as well (see [`docs/development.md`](./docs/development.md)). The
store package lists none, since those links name the id a build from source
has (see
[`docs/how-it-works.md`](./docs/how-it-works.md#the-list-and-what-it-is-keyed-to)). A
link from anywhere else is refused with `ERR_BLOCKED_BY_CLIENT`, although the
same URL typed into the address bar opens. Being listed also lets those pages put
`split.html` in a frame of their own, where it would be their page showing
other sites with the refusal to be framed taken away — so a split view that
finds itself framed draws nothing.

### From the context menu

Any web page has **Open in a split to the right** and **Open in a split below**
in its context menu, under **Split View** (**右に分割して開く** and
**下に分割して開く** when Chrome's language is Japanese). A link that is not to a
web page — `mailto:`, say — does not have them, and neither do a selection or a
text field.

- **In a split view**, the pane the menu was opened in is split as its `||` or
  `=` button splits it, and the link opens in the new pane; opened on the page
  rather than on a link, the new pane is left empty. A frame embedded in a
  pane's page cannot say which pane it is in, so from there the active pane is
  split — the one whose toolbar was used last.
- **In any other tab**, a new split view opens in its place, with the page on
  the left or at the top and the link beside or below it, half and half, or an
  empty pane when the menu was not opened on a link. The tab is closed once the
  split view has opened, and is in Chrome's recently closed list like any other;
  a pinned tab is kept. Each one is added to the list of split views, named
  after the tab's title.

**Reopen in Split View** (**Split View で開き直す**) is in the context menu of
any web page, and in the toolbar button's, where it reaches the tab whatever the
page is doing with its own right click. It moves the tab into a split view: the
page alone, in one pane, named after the tab's title and added to the list,
opened where the tab was and the tab closed as above, a pinned tab kept. Split
it from there. A tab whose page is not a web page — `chrome://`, say — has
nothing to put in a pane, and a split view's own tab is one already; neither
opens anything, though the item is also shown inside a split view's panes.

They do nothing in an incognito window, where the page would be saved in the
list.

### GitHub pull requests

The **⧉ Split view** button on a pull request's page on github.com, and **Open
pull request in Split View** in the context menu of a link to one, are [GitHub
View Defaults](../github-view-defaults-extension/README.md#pull-requests)'s:
install it beside this one to have them. They were this extension's once, and
moved because they follow GitHub's markup and change with it: an update of this
extension closes every split view open, and an update of that one closes
nothing. What they open is a URL like any other here ([Open from a
URL](#open-from-a-url)), in one saved split view, **GitHub pull request**, which
they reuse instead of adding one to the list each time; the
PR Manager's links use another, so the two do not replace each other's.

So that GitHub View Defaults can tell whether this extension is installed — it
shows the button only then — one file, `icons/16.png`, is listed for every other
extension to fetch (`splitViewPresencePath` in `split-view-link`). A web page
cannot fetch it, and it says nothing but that the extension is there.

#### Another extension's buttons in a pane

Chrome lets no extension touch a page inside another extension's page, so
nothing of GitHub View Defaults runs in a pane here — not its content scripts,
not `chrome.scripting`. Its **＋ merge-queued** button is in the panes all the
same, because this extension draws it there and works it for GitHub View
Defaults, through what `split-view-link` calls the pane bridge
(`apps/split-view-link/src/pane-bridge.mts`):

- When a pane shows a page, this extension asks GitHub View Defaults which
  buttons that address gets — the merge-queued one on the conversation of a
  `noshiro-pf/mono` pull request, none anywhere else — and draws them at the
  pane's bottom left.
- When one is pressed, it tells GitHub View Defaults which pane, and shows what
  it answers on the button. Until that answer, and in that pane only,
  GitHub View Defaults may ask this extension to find, read, click and type into
  elements of the pane's page, from a fixed list of steps; that is how it works
  GitHub's label picker there.

This extension knows nothing of what the button does, so a change to GitHub's
label picker is GitHub View Defaults' to follow and never needs an update here.
It acts for one extension only, GitHub View Defaults by the id the `key` in its
manifest gives a build from source (`paneBridgePartnerIds`), and for no other
that asks.

## Good to know

- **Most sites ask not to be shown inside another page.** For its own panes, and
  only in the tab a split view is open in, the extension removes that refusal;
  browsing in every other tab is untouched. Each pane is sandboxed so that a
  page in it cannot take over the whole tab.
- **Some pages cannot be put in a pane by anything** — `chrome://` pages, the
  Chrome Web Store, other extensions' pages. A pane showing one says so, and
  offers to open it in an ordinary tab.
- **A site may show you signed out in a pane**, because a pane is a third-party
  context for cookies. A sign-in or payment page that needs to take over the tab
  is stopped by the pane's sandbox; the padlock in the pane's toolbar turns the
  sandbox off for that one pane.
- **If a pane stays blank on a site that loads fine in a tab**, the site's own
  service worker may be answering for it — a signed-in GitHub is the usual case.
  The pane offers to clear it, once or always for that site.

The reasons behind each of these are in
[`docs/how-it-works.md`](./docs/how-it-works.md#what-will-not-open-in-a-pane-and-why).

## Permissions

| permission                            | why                                                       |
| :------------------------------------ | :-------------------------------------------------------- |
| `declarativeNetRequestWithHostAccess` | to remove the "do not frame me" headers for the panes     |
| `host_permissions: <all_urls>`        | those rules only act on sites the extension has access to |
| `storage`                             | to save your split views                                  |
| `favicon`                             | to show each site's icon in its pane's toolbar            |
| `contextMenus`                        | for **Open in a split to the right** / **below**          |

## For developers

| document                                                   | what is in it                                                               |
| :--------------------------------------------------------- | :-------------------------------------------------------------------------- |
| [`docs/development.md`](./docs/development.md)             | setup, building, the smoke test, screenshots and packing                    |
| [`docs/how-it-works.md`](./docs/how-it-works.md)           | the design: header rules, sandbox, service workers, the pinned extension id |
| [`docs/storage-and-state.md`](./docs/storage-and-state.md) | what is stored, key by key, and the messages between the page and the panes |
| [`docs/store-listing.md`](./docs/store-listing.md)         | the Chrome Web Store copy and permission justifications                     |
