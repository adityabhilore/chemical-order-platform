// Word-style text box for formatted text (e.g. category descriptions): font, size, bold,
// italic, underline, strikethrough, font colour, highlight colour, bullet and numbered lists, alignment, undo / redo and
// "clear formatting". With `pageTools` (information pages) it also offers headings, quotes and links. It produces HTML; the server keeps only these same choices
// (@bhilore/shared/constants/richText), so what you see here is what the website shows.
import { useEffect, useId, useRef, useState } from 'react';
import {
  RICH_TEXT_COLORS,
  RICH_TEXT_FONTS,
  RICH_TEXT_HIGHLIGHTS,
  RICH_TEXT_SIZES,
  sameColor,
} from '@bhilore/shared/constants/richText';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {
  BackgroundColor,
  Color,
  FontFamily,
  FontSize,
  TextStyle,
} from '@tiptap/extension-text-style';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Ban,
  Baseline,
  Bold,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { normaliseLink } from '../../lib/links.js';
import { Field } from './Field.jsx';
import { controlBorder, describedBy, useFieldIds } from './field-utils.js';

/** Compares font lists written with ' or " (browsers change the quotes). */
const sameFont = (a = '', b = '') => a.replace(/["']/g, '') === b.replace(/["']/g, '');

/** Only what the website keeps (see server/src/lib/richText.js). */
const buildExtensions = (pageTools) => [
  StarterKit.configure({
    heading: pageTools ? { levels: [2, 3] } : false,
    blockquote: pageTools ? {} : false,
    link: pageTools
      ? {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          // The server decides target/rel (outside links open in a new tab)
          HTMLAttributes: { target: null, rel: null },
        }
      : false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
  }),
  TextStyle,
  FontFamily,
  FontSize,
  Color,
  BackgroundColor,
  TextAlign.configure({ types: pageTools ? ['paragraph', 'heading'] : ['paragraph'] }),
];

const PARAGRAPH_STYLES = [
  { value: 'p', label: 'Normal text' },
  { value: '2', label: 'Heading' },
  { value: '3', label: 'Subheading' },
];

function ToolButton({ icon: Icon, label, active, onClick, disabled }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()} // keep the text selection
      onClick={onClick}
      className={cn(
        'grid size-8 place-items-center rounded-lg text-neutral-700 transition-colors',
        'hover:bg-neutral-100 hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-40',
        active && 'bg-primary-100 text-primary-800 hover:bg-primary-100',
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}

/**
 * Toolbar button that opens a small colour palette (font colour, highlight).
 * Esc or a click outside closes it; focus returns to the button.
 */
function ColorMenu({ icon: Icon, label, colors, current, onPick, disabled, barFallback }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const buttonRef = useRef(null);
  const chosen = colors.find((color) => color.value && sameColor(color.value, current));

  useEffect(() => {
    if (!open) return undefined;
    const box = boxRef.current;
    (
      box.querySelector('[aria-pressed="true"]') ?? box.querySelector('[role="group"] button')
    )?.focus();
    const onPointer = (event) => !box.contains(event.target) && setOpen(false);
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); // close the palette, not the dialog around it
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('mousedown', onPointer);
    box.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      box.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()} // keep the text selection
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'grid h-8 w-9 place-items-center rounded-lg text-neutral-700 transition-colors',
          'hover:bg-neutral-100 hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-40',
          open && 'bg-neutral-100',
        )}
      >
        <span className="flex flex-col items-center">
          <Icon className="size-4" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="mt-0.5 h-1 w-4 rounded-full bg-(--swatch)"
            style={{ '--swatch': chosen?.value ?? barFallback }}
          />
        </span>
      </button>
      {open && (
        <div
          role="group"
          aria-label={label}
          className="absolute top-full left-0 z-20 mt-1 grid w-max grid-cols-5 gap-1.5 rounded-xl border border-neutral-200 bg-white p-2 shadow-lg"
        >
          {colors.map((color) => {
            const active = color.value ? sameColor(color.value, current) : !chosen;
            return (
              <button
                key={color.label}
                type="button"
                title={color.label}
                aria-label={color.label}
                aria-pressed={active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onPick(color.value);
                  setOpen(false);
                }}
                className={cn(
                  'grid size-7 place-items-center rounded-md border border-neutral-300 bg-(--swatch) text-neutral-600',
                  'hover:scale-110 transition-transform',
                  active && 'ring-2 ring-primary-600 ring-offset-1',
                )}
                style={{ '--swatch': color.value || 'transparent' }}
              >
                {!color.value && <Ban className="size-4" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Toolbar button with a small box to add, change or remove a link on the selected text. */
function LinkMenu({ editor, current, disabled }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const boxRef = useRef(null);
  const buttonRef = useRef(null);
  const inputId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const box = boxRef.current;
    box.querySelector('input')?.focus();
    const onPointer = (event) => !box.contains(event.target) && setOpen(false);
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); // close the box, not the page or dialog around it
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('mousedown', onPointer);
    box.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      box.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const apply = () => {
    const href = normaliseLink(text);
    if (href === null) {
      setProblem('Enter a web address, an email, a phone number or a page such as /products.');
      return;
    }
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!href) chain.unsetLink().run();
    else if (editor.state.selection.empty && !current) {
      // Nothing selected: insert the address itself as the link text
      chain
        .insertContent({
          type: 'text',
          text: text.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    } else chain.setLink({ href }).run();
    setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        title="Link"
        aria-label="Link"
        aria-haspopup="true"
        aria-expanded={open}
        aria-pressed={Boolean(current)}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()} // keep the text selection
        onClick={() => {
          setText(current ?? '');
          setProblem('');
          setOpen((value) => !value);
        }}
        className={cn(
          'grid size-8 place-items-center rounded-lg text-neutral-700 transition-colors',
          'hover:bg-neutral-100 hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-40',
          (open || current) && 'bg-primary-100 text-primary-800 hover:bg-primary-100',
        )}
      >
        <Link2 className="size-4" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="group"
          aria-label="Link"
          className="absolute top-full right-0 z-20 mt-1 w-72 rounded-xl border border-neutral-200 bg-white p-3 shadow-lg sm:right-auto sm:left-0"
        >
          <label htmlFor={inputId} className="text-sm font-medium text-neutral-800">
            Link address
          </label>
          <input
            id={inputId}
            type="text"
            inputMode="url"
            value={text}
            placeholder="https://… or /products"
            aria-invalid={problem ? 'true' : 'false'}
            aria-describedby={problem ? `${inputId}-problem` : undefined}
            onChange={(event) => {
              setText(event.target.value);
              setProblem('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault(); // do not submit the form
                apply();
              }
            }}
            className={cn(
              'mt-1 h-9 w-full rounded-lg border bg-white px-2.5 text-sm text-neutral-900',
              'focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 focus-visible:outline-none',
              problem ? 'border-danger-600' : 'border-neutral-300',
            )}
          />
          {problem && (
            <p id={`${inputId}-problem`} className="mt-1 text-xs text-danger-700">
              {problem}
            </p>
          )}
          <div className="mt-2 flex justify-end gap-2">
            {current && (
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  setOpen(false);
                }}
                className="h-8 rounded-lg px-3 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
              >
                Remove link
              </button>
            )}
            <button
              type="button"
              onClick={apply}
              className="h-8 rounded-lg bg-primary-700 px-3 text-sm font-medium text-white hover:bg-primary-800"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const selectClass =
  'h-8 rounded-lg border border-neutral-300 bg-white px-2 text-sm text-neutral-800 ' +
  'hover:border-neutral-500 focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 focus-visible:outline-none';

/**
 * @param {{ label: string, value: string, onChange: (html: string) => void, onBlur?: () => void,
 *   hint?: string, error?: string, required?: boolean, className?: string, id?: string,
 *   pageTools?: boolean, tall?: boolean }} props
 *   value/onChange: HTML ('' when empty). Use with react-hook-form's <Controller>.
 *   pageTools: headings, quotes and links (information pages). tall: a bigger writing area.
 */
export function RichTextEditor({
  label,
  value,
  onChange,
  onBlur,
  hint,
  error,
  required,
  className,
  id,
  pageTools = false,
  tall = false,
}) {
  const ids = useFieldIds(id);
  const labelId = `${ids.fieldId}-label`;

  const editor = useEditor({
    extensions: buildExtensions(pageTools),
    content: value || '',
    editorProps: {
      attributes: {
        id: ids.fieldId,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        ...(describedBy({ error, hint, ...ids }) && {
          'aria-describedby': describedBy({ error, hint, ...ids }),
        }),
        ...(error && { 'aria-invalid': 'true' }),
        class: cn(
          'rich-text overflow-y-auto px-3 py-2.5 focus-visible:outline-none',
          tall ? 'min-h-80 max-h-[70vh]' : 'min-h-36 max-h-96',
        ),
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? '' : current.getHTML()),
    onBlur: () => onBlur?.(),
  });

  // The form loads another record (e.g. "Edit" on a different row): show its text
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if ((value || '') !== current) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [editor, value]);

  // The error / hint can change after the editor was created
  const describedById = describedBy({ error, hint, ...ids });
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          ...editor.options.editorProps.attributes,
          'aria-describedby': describedById ?? '',
          'aria-invalid': error ? 'true' : 'false',
        },
      },
    });
  }, [editor, error, describedById]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            underline: e.isActive('underline'),
            strike: e.isActive('strike'),
            bullet: e.isActive('bulletList'),
            ordered: e.isActive('orderedList'),
            quote: e.isActive('blockquote'),
            heading: e.isActive('heading', { level: 2 })
              ? '2'
              : e.isActive('heading', { level: 3 })
                ? '3'
                : 'p',
            link: e.isActive('link') ? (e.getAttributes('link').href ?? '') : '',
            align:
              ['center', 'right', 'justify'].find((a) => e.isActive({ textAlign: a })) ?? 'left',
            font: e.getAttributes('textStyle').fontFamily ?? '',
            size: e.getAttributes('textStyle').fontSize ?? '',
            color: e.getAttributes('textStyle').color ?? '',
            highlight: e.getAttributes('textStyle').backgroundColor ?? '',
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  const run = (command) => () => command(editor.chain().focus()).run();
  const fontValue = RICH_TEXT_FONTS.find((font) => sameFont(font.value, state?.font))?.value ?? '';

  return (
    <Field
      label={label}
      labelId={labelId}
      hint={hint}
      error={error}
      required={required}
      optional={!required}
      className={className}
      {...ids}
    >
      <div
        className={cn(
          'rounded-xl border bg-white shadow-xs transition duration-150',
          'focus-within:border-primary-600 focus-within:ring-4 focus-within:ring-primary-500/15',
          controlBorder(Boolean(error)),
        )}
      >
        <div
          role="toolbar"
          aria-label={`Formatting for ${label}`}
          aria-controls={ids.fieldId}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 [&>div+div]:border-l [&>div+div]:border-neutral-200 [&>div+div]:pl-2 rounded-t-xl border-b border-neutral-200 bg-neutral-50 px-2 py-1.5"
        >
          {pageTools && (
            <div className="flex items-center gap-0.5">
              <select
                aria-label="Paragraph style"
                title="Paragraph style"
                className={cn(selectClass, 'w-32')}
                value={state?.heading ?? 'p'}
                disabled={!editor}
                onChange={(event) =>
                  event.target.value === 'p'
                    ? editor.chain().focus().setParagraph().run()
                    : editor
                        .chain()
                        .focus()
                        .setHeading({ level: Number(event.target.value) })
                        .run()
                }
              >
                {PARAGRAPH_STYLES.map((style) => (
                  <option key={style.value} value={style.value}>
                    {style.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-center gap-0.5">
            <select
              aria-label="Font"
              title="Font"
              className={cn(selectClass, 'w-36')}
              value={fontValue}
              disabled={!editor}
              onChange={(event) =>
                event.target.value
                  ? editor.chain().focus().setFontFamily(event.target.value).run()
                  : editor.chain().focus().unsetFontFamily().run()
              }
            >
              {RICH_TEXT_FONTS.map((font) => (
                <option key={font.label} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Text size"
              title="Text size"
              className={cn(selectClass, 'w-24')}
              value={RICH_TEXT_SIZES.some((size) => size.value === state?.size) ? state.size : ''}
              disabled={!editor}
              onChange={(event) =>
                event.target.value
                  ? editor.chain().focus().setFontSize(event.target.value).run()
                  : editor.chain().focus().unsetFontSize().run()
              }
            >
              {RICH_TEXT_SIZES.map((size) => (
                <option key={size.label} value={size.value}>
                  {size.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-0.5">
            <ToolButton
              icon={Bold}
              label="Bold (Ctrl+B)"
              active={state?.bold}
              onClick={run((c) => c.toggleBold())}
            />
            <ToolButton
              icon={Italic}
              label="Italic (Ctrl+I)"
              active={state?.italic}
              onClick={run((c) => c.toggleItalic())}
            />
            <ToolButton
              icon={Underline}
              label="Underline (Ctrl+U)"
              active={state?.underline}
              onClick={run((c) => c.toggleUnderline())}
            />
            <ToolButton
              icon={Strikethrough}
              label="Strikethrough"
              active={state?.strike}
              onClick={run((c) => c.toggleStrike())}
            />
          </div>
          <div className="flex items-center gap-0.5">
            <ColorMenu
              icon={Baseline}
              label="Font colour"
              colors={RICH_TEXT_COLORS}
              current={state?.color}
              barFallback="currentColor"
              disabled={!editor}
              onPick={(value) =>
                value
                  ? editor.chain().focus().setColor(value).run()
                  : editor.chain().focus().unsetColor().run()
              }
            />
            <ColorMenu
              icon={Highlighter}
              label="Highlight colour"
              colors={RICH_TEXT_HIGHLIGHTS}
              current={state?.highlight}
              barFallback="transparent"
              disabled={!editor}
              onPick={(value) =>
                value
                  ? editor.chain().focus().setBackgroundColor(value).run()
                  : editor.chain().focus().unsetBackgroundColor().run()
              }
            />
          </div>
          <div className="flex items-center gap-0.5">
            <ToolButton
              icon={List}
              label="Bullet list"
              active={state?.bullet}
              onClick={run((c) => c.toggleBulletList())}
            />
            <ToolButton
              icon={ListOrdered}
              label="Numbered list"
              active={state?.ordered}
              onClick={run((c) => c.toggleOrderedList())}
            />
            {pageTools && (
              <>
                <ToolButton
                  icon={Quote}
                  label="Quote"
                  active={state?.quote}
                  onClick={run((c) => c.toggleBlockquote())}
                />
                <LinkMenu editor={editor} current={state?.link} disabled={!editor} />
              </>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <ToolButton
              icon={AlignLeft}
              label="Align left"
              active={state?.align === 'left'}
              onClick={run((c) => c.setTextAlign('left'))}
            />
            <ToolButton
              icon={AlignCenter}
              label="Align center"
              active={state?.align === 'center'}
              onClick={run((c) => c.setTextAlign('center'))}
            />
            <ToolButton
              icon={AlignRight}
              label="Align right"
              active={state?.align === 'right'}
              onClick={run((c) => c.setTextAlign('right'))}
            />
            <ToolButton
              icon={AlignJustify}
              label="Justify"
              active={state?.align === 'justify'}
              onClick={run((c) => c.setTextAlign('justify'))}
            />
          </div>
          <div className="flex items-center gap-0.5">
            <ToolButton
              icon={Undo2}
              label="Undo (Ctrl+Z)"
              disabled={!state?.canUndo}
              onClick={run((c) => c.undo())}
            />
            <ToolButton
              icon={Redo2}
              label="Redo (Ctrl+Y)"
              disabled={!state?.canRedo}
              onClick={run((c) => c.redo())}
            />
            <ToolButton
              icon={RemoveFormatting}
              label="Clear formatting"
              onClick={run((c) => c.unsetAllMarks().clearNodes().unsetTextAlign())}
            />
          </div>
        </div>
        <EditorContent editor={editor} />
      </div>
    </Field>
  );
}
