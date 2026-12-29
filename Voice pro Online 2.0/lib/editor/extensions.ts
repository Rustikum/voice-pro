import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";

export const EDITOR_PLACEHOLDER =
  "Начните печатать или нажмите «Начать диктовку»…";

export const editorExtensions = [
  StarterKit.configure({
    heading: false,
    codeBlock: false,
    blockquote: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    horizontalRule: false,
    strike: false,
    code: false,
  }),
  Underline,
  Highlight.configure({ multicolor: true }),
  Placeholder.configure({ placeholder: EDITOR_PLACEHOLDER }),
];