// Quick Star • Super Productivity • 1.0.0
// The row button uses the current renderer's markup. All writes go through
// PluginAPI.updateTask and touch only the priority of one open task.
(() => {
  'use strict';
  const api = PluginAPI;
  const ROW = 'task[data-task-id]';
  const STRIP = '.first-line > .all-controls-wrapper';
  const BUTTON = 'button[data-quick-star]';
  const pending = new Set();
  let disposed = false;

  const style = document.createElement('style');
  style.dataset.quickStar = '';
  style.textContent = `
    task .all-controls-wrapper > button[data-quick-star] {
      appearance: none; display: inline-flex; align-items: center; justify-content: center;
      position: relative; align-self: center; order: 100; flex: 0 0 36px;
      width: 36px; height: 36px; border: 0; padding: 0; margin: 0;
      border-radius: 50%; color: inherit; cursor: pointer; background: transparent;
      touch-action: manipulation; -webkit-tap-highlight-color: transparent;
    }
    task .all-controls-wrapper > button[data-quick-star] svg {
      width: 21px; height: 21px; pointer-events: none; opacity: .6;
      stroke: currentColor; stroke-width: 1.7; stroke-linejoin: round; fill: none;
    }
    task .all-controls-wrapper > button[data-quick-star][aria-pressed=true] svg {
      opacity: 1; fill: #ffbe25; stroke: #b87700; stroke-width: 1.25;
    }
    task .all-controls-wrapper > button[data-quick-star]:focus-visible {
      outline: 2px solid currentColor; outline-offset: -3px;
    }
    task .all-controls-wrapper > button[data-quick-star]:active { transform: scale(.9); }
    @media (hover:hover) {
      task button[data-quick-star]:hover { background: color-mix(in srgb,currentColor 9%,transparent); }
      task button[data-quick-star]:hover svg { opacity: 1; }
    }
    @media (pointer:coarse) {
      task .all-controls-wrapper > button[data-quick-star] {
        flex-basis: 44px; width: 44px; height: 44px;
      }
      task .all-controls-wrapper > button[data-quick-star] svg { width: 23px; height: 23px; }
    }
    task :is(.all-controls-wrapper):has(> button[data-quick-star][aria-pressed=true])
      > task-priority-indicator[data-priority="3"] { display: none !important; }
    task:is(.isDone,.isTouchSelectionMode) > swipe-block
      .all-controls-wrapper > button[data-quick-star] { display: none !important; }
    .cdk-drag-preview button[data-quick-star] { pointer-events: none; }
  `;
  document.head.appendChild(style);

  function notify(msg) {
    if (!disposed) api.showSnack({msg, type: 'WARNING'});
  }

  async function toggle(id, origin) {
    if (disposed || !id || pending.has(id)) return;
    pending.add(id);
    try {
      // Resolve the latest value by ID, even after a remote update or reorder.
      const t = (await api.getTasks()).find(task => task.id === id);
      if (disposed || (origin && (!origin.isConnected || origin.dataset.taskId !== id))) return;
      if (!t || t.isDone || t.wontDoOn) {
        notify('Choose an open task to change its star.');
        return;
      }
      const high = t.priority === 3 || t.priority === 'high';
      await api.updateTask(id, {priority: high ? null : 3});
    } catch {
      notify('Could not change this star. Check the task and try again.');
    } finally {
      pending.delete(id);
    }
  }

  function createStar() {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.quickStar = '';
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d','M12 2.3 15 8.55 21.95 9.5 16.88 14.34 18.1 21.2 12 17.92 5.9 21.2 7.12 14.34 2.05 9.5 9 8.55 Z');
    svg.appendChild(path);
    button.appendChild(svg);
    const stop = ev => ev.stopPropagation();
    for (const event of ['pointerdown','pointerup','mousedown','mouseup','dblclick','touchstart','touchend']) {
      button.addEventListener(event,stop,{passive:true});
    }
    for (const event of ['keydown','keyup']) {
      button.addEventListener(event,ev => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.stopPropagation();
          if (ev.repeat) ev.preventDefault();
        }
      });
    }
    button.addEventListener('click',ev => {
      ev.stopPropagation();
      ev.preventDefault();
      const row = button.closest(ROW);
      if (!row || row.matches('.isDone,.isTouchSelectionMode') || row.closest('.cdk-drag-preview')) return;
      void toggle(row.dataset.taskId,row);
    });
    return button;
  }

  // Reflect the app's own rendered priority. This covers synchronization,
  // recurring copies and changes made in menus without polling the task store.
  function paint(strip) {
    if (!strip.isConnected || !strip.closest(ROW) || strip.closest('.cdk-drag-preview')) return;
    const level = strip.querySelector(':scope > task-priority-indicator')?.getAttribute('data-priority');
    const active = level === '3' || level === 'high';
    let button = strip.querySelector(':scope > '+BUTTON);
    if (!button) {
      button = createStar();
      strip.appendChild(button);
    }
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label','Star task');
    button.title = active ? 'Remove star and clear priority' : 'Star and set High priority';
  }

  const observer = new MutationObserver(records => {
    if (disposed) return;
    const strips = new Set();
    for (const m of records) {
      const el = m.target;
      if (el.nodeType !== 1) continue;
      if (el.matches(STRIP)) strips.add(el);
      else if (el.matches('task-priority-indicator') && el.parentElement?.matches(STRIP))
        strips.add(el.parentElement);
      if (m.attributeName === 'data-task-id') el.querySelectorAll(STRIP).forEach(s=>strips.add(s));
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(STRIP)) strips.add(node);
        else if (node.firstElementChild) node.querySelectorAll(STRIP).forEach(s=>strips.add(s));
      }
    }
    strips.forEach(paint);
  });

  api.onUnload(() => {
    disposed = true;
    observer.disconnect();
    style.remove();
    document.querySelectorAll(BUTTON).forEach(button=>button.remove());
  });
  observer.observe(document.body, {childList:true,subtree:true,attributes:true,
    attributeFilter:['data-priority','data-task-id']});
  document.querySelectorAll(STRIP).forEach(paint);

  api.registerShortcut({
    id: 'toggle-star',
    label: 'Toggle star',
    onExec: async () => {
      try {
        const t = await api.getFocusedTask();
        if (!t) return notify('Focus a task first.');
        await toggle(t.id);
      } catch {
        notify('Could not read the focused task.');
      }
    }
  });
})();
