import { createContext, useContext, useRef } from "react";
import { faImage } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  BoldItalicUnderlineToggles,
  imagePlugin,
  insertImage$,
  ListsToggle,
  listsPlugin,
  maxLengthPlugin,
  MDXEditor,
  toolbarPlugin,
  usePublisher,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";

const AttachmentAction = createContext(null);

function AttachButton() {
  const {
    prepareImage,
    attachmentDisabled,
    attachmentLimitReached,
    onAttachmentLimit,
  } = useContext(AttachmentAction);
  const insertImage = usePublisher(insertImage$);
  const inputRef = useRef(null);
  return (
    <>
      <button
        type="button"
        className="board-editor-attach"
        title="이미지 첨부"
        aria-label="이미지 첨부"
        onClick={() =>
          attachmentLimitReached
            ? onAttachmentLimit()
            : inputRef.current?.click()
        }
        disabled={attachmentDisabled}
      >
        <FontAwesomeIcon icon={faImage} aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.gif,.webp,.bmp"
        hidden
        onChange={(event) => {
          const file = event.target.files[0];
          if (file && !attachmentDisabled) {
            const image = prepareImage(file);
            if (image) insertImage(image);
          }
          event.target.value = "";
        }}
      />
    </>
  );
}

const plugins = [
  listsPlugin(),
  toolbarPlugin({
    toolbarContents: () => (
      <>
        <BoldItalicUnderlineToggles options={["Bold", "Italic"]} />
        <ListsToggle options={["bullet", "number"]} />
        <AttachButton />
      </>
    ),
  }),
];

const labels = {
  "toolbar.bold": "굵게",
  "toolbar.removeBold": "굵게 해제",
  "toolbar.italic": "기울임",
  "toolbar.removeItalic": "기울임 해제",
  "toolbar.bulletedList": "글머리 목록",
  "toolbar.numberedList": "번호 목록",
  "imageEditor.deleteImage": "이미지 삭제",
};

export default function BoardEditor({
  initialMarkdown,
  maxLength,
  onChange,
  prepareImage,
  previewImage,
  attachmentDisabled,
  attachmentLimitReached,
  onAttachmentLimit,
}) {
  return (
    <AttachmentAction.Provider
      value={{
        prepareImage,
        attachmentDisabled,
        attachmentLimitReached,
        onAttachmentLimit,
      }}
    >
      <MDXEditor
        className="board-editor mdxeditor-full-height"
        contentEditableClassName="board-editor-body"
        markdown={initialMarkdown}
        onChange={(value, initialNormalize) => {
          if (!initialNormalize) onChange(value);
        }}
        translation={(key, fallback) => labels[key] ?? fallback}
        plugins={[
          ...plugins,
          maxLengthPlugin(maxLength),
          imagePlugin({
            imagePreviewHandler: previewImage,
            disableImageResize: true,
            disableImageSettingsButton: true,
          }),
        ]}
      />
    </AttachmentAction.Provider>
  );
}
