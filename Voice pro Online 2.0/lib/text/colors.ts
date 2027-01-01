export type Rgb = { r: number; g: number; b: number };

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "");
  const value = parseInt(clean, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

export function parseRgb(color: string): Rgb | null {
  if (!color) return null;

  if (color.startsWith("#")) {
    const clean = color.slice(1);
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16),
        g: parseInt(clean[1] + clean[1], 16),
        b: parseInt(clean[2] + clean[2], 16),
      };
    }
    if (clean.length === 6) return hexToRgb(clean);
    return null;
  }

  const match = color.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!match) return null;

  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
  };
}

export function cssColorToHex(color: string): string | undefined {
  const parsed = parseRgb(color);
  if (!parsed) return undefined;

  const toHex = (value: number) =>
    Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0");

  return `${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`.toUpperCase();
}

export function hasBackground(element: Element, target: Rgb) {
  if (!(element instanceof HTMLElement)) return false;

  const parsed = parseRgb(element.style.backgroundColor || "");
  return (
    !!parsed &&
    parsed.r === target.r &&
    parsed.g === target.g &&
    parsed.b === target.b
  );
}

export function findColoredAncestor(
  node: Node,
  editor: HTMLElement,
  target: Rgb
): HTMLElement | null {
  let current: Node | null =
    node.nodeType === Node.TEXT_NODE ? node.parentNode : node;

  while (current && current !== editor) {
    if (
      current.nodeType === Node.ELEMENT_NODE &&
      hasBackground(current as Element, target)
    ) {
      return current as HTMLElement;
    }
    current = current.parentNode;
  }

  return null;
}

export function stripBackground(root: Node, target: Rgb) {
  const elements: HTMLElement[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);

  let node = walker.nextNode();
  while (node) {
    elements.push(node as HTMLElement);
    node = walker.nextNode();
  }

  for (const element of elements) {
    if (!hasBackground(element, target)) continue;

    element.style.backgroundColor = "";

    if (
      element.tagName === "SPAN" &&
      !element.getAttribute("style")?.trim() &&
      !element.getAttribute("class")
    ) {
      const parent = element.parentNode;
      if (!parent) continue;

      while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
      }
      parent.removeChild(element);
    }
  }
}

export function dropEmptySpans(root: Node) {
  if (!(root instanceof HTMLElement)) return;

  root.querySelectorAll("span").forEach((span) => {
    if (!span.textContent && !span.querySelector("br")) {
      span.remove();
    }
  });
}

export function removeHighlightFromRange(
  range: Range,
  editor: HTMLElement,
  target: Rgb
) {
  const element = findColoredAncestor(range.startContainer, editor, target);
  if (!element) return false;

  if (
    !element.contains(range.startContainer) ||
    !element.contains(range.endContainer)
  ) {
    return false;
  }

  const afterRange = document.createRange();
  afterRange.setStart(range.endContainer, range.endOffset);
  afterRange.setEnd(element, element.childNodes.length);
  const afterFragment = afterRange.extractContents();

  const right = element.cloneNode(false) as HTMLElement;
  right.appendChild(afterFragment);

  const middleFragment = range.extractContents();
  stripBackground(middleFragment, target);

  const first = middleFragment.firstChild;
  const last = middleFragment.lastChild;

  const parent = element.parentNode;
  if (!parent) return false;

  const reference = element.nextSibling;

  parent.insertBefore(middleFragment, reference);
  if (right.childNodes.length > 0) {
    parent.insertBefore(right, reference);
  }

  if (element.childNodes.length === 0) {
    parent.removeChild(element);
  }

  if (first && last) {
    const nextRange = document.createRange();
    nextRange.setStartBefore(first);
    nextRange.setEndAfter(last);

    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(nextRange);
    }
  }

  dropEmptySpans(parent);

  return true;
}

export function wrapRangeWithBackground(range: Range, hex: string) {
  const span = document.createElement("span");
  span.style.backgroundColor = hex;

  try {
    range.surroundContents(span);
  } catch {
    const fragment = range.extractContents();
    span.appendChild(fragment);
    range.insertNode(span);
  }

  const selection = window.getSelection();
  if (selection) {
    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    selection.removeAllRanges();
    selection.addRange(nextRange);
  }
}