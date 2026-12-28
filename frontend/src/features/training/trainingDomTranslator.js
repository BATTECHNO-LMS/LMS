import { translateTrainingText } from './trainingUiTranslation.js';

const ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'alt'];
const SKIPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

function isSkipped(element) {
  return Boolean(element && (SKIPPED_TAGS.has(element.tagName) || element.isContentEditable));
}

/**
 * Translate rendered training UI text to English while the returned disposer is pending.
 * Values rewritten by React after a translation are treated as new source text.
 */
export function startTrainingDomTranslation(root) {
  const textState = new WeakMap();
  const attrState = new WeakMap();
  const pinnedOptions = new Set();

  function translateNode(node) {
    const parent = node.parentElement;
    if (isSkipped(parent)) return;
    const current = node.nodeValue ?? '';
    const state = textState.get(node);
    if (state && current === state.applied) return;
    const applied = translateTrainingText(current);
    if (applied === current) {
      textState.delete(node);
      return;
    }
    if (parent?.tagName === 'OPTION' && !parent.hasAttribute('value')) {
      parent.setAttribute('value', parent.value);
      pinnedOptions.add(parent);
    }
    textState.set(node, { source: current, applied });
    node.nodeValue = applied;
  }

  function translateAttributes(element) {
    let states = attrState.get(element);
    for (const name of ATTRIBUTES) {
      const current = element.getAttribute(name);
      if (current == null) continue;
      const state = states?.[name];
      if (state && current === state.applied) continue;
      const applied = translateTrainingText(current);
      if (applied === current) {
        if (state) delete states[name];
        continue;
      }
      if (!states) {
        states = {};
        attrState.set(element, states);
      }
      states[name] = { source: current, applied };
      element.setAttribute(name, applied);
    }
  }

  function walk(node, onElement, onText) {
    if (node.nodeType === Node.TEXT_NODE) {
      onText(node);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    onElement(node);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let next = walker.nextNode(); next; next = walker.nextNode()) {
      if (next.nodeType === Node.TEXT_NODE) onText(next);
      else onElement(next);
    }
  }

  const apply = (node) => walk(node, translateAttributes, translateNode);
  apply(root);

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') translateNode(mutation.target);
      else if (mutation.type === 'attributes') translateAttributes(mutation.target);
      else mutation.addedNodes.forEach(apply);
    }
    observer.takeRecords();
  });
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES,
  });

  const nativeConfirm = window.confirm;
  const nativeAlert = window.alert;
  const nativePrompt = window.prompt;
  window.confirm = (message) => nativeConfirm.call(window, translateTrainingText(message));
  window.alert = (message) => nativeAlert.call(window, translateTrainingText(message));
  window.prompt = (message, value) => nativePrompt.call(window, translateTrainingText(message), value);

  return () => {
    observer.disconnect();
    window.confirm = nativeConfirm;
    window.alert = nativeAlert;
    window.prompt = nativePrompt;
    walk(
      root,
      (element) => {
        const states = attrState.get(element);
        if (!states) return;
        for (const [name, state] of Object.entries(states)) {
          if (element.getAttribute(name) === state.applied) element.setAttribute(name, state.source);
        }
      },
      (node) => {
        const state = textState.get(node);
        if (state && node.nodeValue === state.applied) node.nodeValue = state.source;
      }
    );
    pinnedOptions.forEach((option) => option.removeAttribute('value'));
  };
}
