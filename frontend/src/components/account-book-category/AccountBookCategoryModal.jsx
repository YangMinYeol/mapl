import { useEffect, useId, useState } from "react";
import {
  usePlannerData,
  usePlannerUser,
} from "../../context/PlannerDataContext";
import { useRefreshAfterChange } from "../../hooks/useRefreshAfterChange";
import { getActionError } from "../../util/error";
import {
  ACCOUNTBOOK_MODAL_MODE,
  getCategoryNameKey,
} from "../../util/accountBookUtil";
import useCategoryStore from "../../stores/useCategoryStore";
import { DEFAULT_COLOR_ID } from "../../util/util";
import Palette from "../common/Palette";
import { useColors } from "../../context/ColorContext";
import ModalLayout from "../common/modal/ModalLayout";
import RecordActions from "../common/modal/RecordActions";
import { useModal } from "../../context/ModalContext";

export default function AccountBookCategoryModal({
  title,
  isOpen,
  onClose,
  mode,
  type,
  onSuccess,
  selectedItem,
  defaultCategoryName,
}) {
  const nameId = useId();
  const user = usePlannerUser();
  const {
    demoCategories,
    categoryApi: {
      addAccountBookCategory,
      deleteAccountBookCategory,
      updateAccountBookCategory,
    },
  } = usePlannerData();
  const { openConfirm, notify } = useModal();
  const colors = useColors();
  const [selectedColorId, setSelectedColorId] = useState(DEFAULT_COLOR_ID);
  const selectedColor = colors.find(
    (color) => color.id === selectedColorId,
  )?.hex;
  const [categoryName, setCategoryName] = useState("");
  const [nameError, setNameError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const isEdit = mode === ACCOUNTBOOK_MODAL_MODE.EDIT;
  const refresh = useRefreshAfterChange();

  useEffect(() => {
    if (isOpen && isEdit && selectedItem) {
      setCategoryName(selectedItem.name);
      setSelectedColorId(selectedItem.colorId);
    }
  }, [isOpen, isEdit, selectedItem]);

  async function saveCategory() {
    const name = categoryName.trim();
    const key = getCategoryNameKey(name);
    if (!key) {
      setNameError("카테고리명을 입력해 주세요.");
      return;
    }

    const { ownerId, incomeCategories, expenseCategories } =
      useCategoryStore.getState();
    const categories =
      demoCategories ??
      (ownerId === user.id ? [...incomeCategories, ...expenseCategories] : []);
    const unchanged = isEdit && getCategoryNameKey(selectedItem.name) === key;
    if (
      !unchanged &&
      categories.some((category) => getCategoryNameKey(category.name) === key)
    ) {
      setNameError("이미 사용 중인 카테고리 이름이에요.");
      return;
    }

    const fields = { name, colorId: selectedColorId };
    setIsLoading(true);
    try {
      if (isEdit) {
        await updateAccountBookCategory({ id: selectedItem.id, ...fields });
      } else {
        await addAccountBookCategory({ userId: user.id, type, ...fields });
      }
      closeModal();
      void refresh(
        "카테고리를 저장했어요. 목록을 갱신하지 못했어요.",
        onSuccess,
      );
    } catch (error) {
      if (error.status === 422) setNameError(error.message);
      else
        handleMutationError(
          error,
          "카테고리를 저장하지 못했어요. 다시 시도해 주세요.",
        );
    } finally {
      setIsLoading(false);
    }
  }

  // 삭제된 항목의 편집을 닫고 목록과 집계를 다시 가져온다.
  function handleMutationError(error, fallback) {
    const message = getActionError(error, fallback);
    if (message) notify(message, "error");
    if (error.status === 409 && isEdit) {
      closeModal();
      void refresh("최신 카테고리 목록을 불러오지 못했어요.", onSuccess);
    }
  }

  function closeModal() {
    setCategoryName("");
    setSelectedColorId(DEFAULT_COLOR_ID);
    setNameError("");
    onClose();
  }

  const content = (
    <div className="record-fields">
      <div className="record-field">
        <label htmlFor={nameId}>이름</label>
        <input
          id={nameId}
          placeholder="카테고리 이름"
          value={categoryName}
          onChange={(event) => {
            setCategoryName(event.target.value);
            setNameError("");
          }}
          maxLength={20}
          aria-invalid={Boolean(nameError) || undefined}
          aria-describedby={nameError ? `${nameId}-error` : undefined}
        />
        {nameError && (
          <p className="record-error" id={`${nameId}-error`} role="alert">
            {nameError}
          </p>
        )}
      </div>
      <fieldset className="record-field">
        <legend>표시 색상</legend>
        <Palette
          selectedColorId={selectedColorId}
          setSelectedColorId={setSelectedColorId}
        />
      </fieldset>
      <div className="category-tag-preview">
        <small>달력 태그 미리보기</small>
        <span style={{ backgroundColor: selectedColor }}>
          {categoryName.trim() || "카테고리"}
        </span>
      </div>
    </div>
  );

  const footer = (
    <RecordActions
      onDelete={
        isEdit && selectedItem && !selectedItem.isDefault
          ? () => {
              openConfirm(
                "카테고리를 삭제할까요?",
                defaultCategoryName
                  ? `이 카테고리의 거래는 ‘${defaultCategoryName}’ 카테고리로 이동해요.`
                  : "이 카테고리의 거래는 같은 유형의 기본 카테고리로 이동해요.",
                async () => {
                  await deleteAccountBookCategory(
                    user.id,
                    type,
                    selectedItem.id,
                  );
                  closeModal();
                  void refresh(
                    "카테고리를 삭제했어요. 목록을 갱신하지 못했어요.",
                    onSuccess,
                  );
                },
                undefined,
                {
                  yes: "삭제",
                  pending: true,
                  danger: true,
                  onError: (error) =>
                    handleMutationError(
                      error,
                      "카테고리를 삭제하지 못했어요. 다시 시도해 주세요.",
                    ),
                },
              );
            }
          : undefined
      }
      onClose={closeModal}
      onSave={saveCategory}
      pending={isLoading ? "save" : null}
      saveLabel={isEdit ? "저장" : "추가"}
    />
  );

  return (
    <ModalLayout
      className="category-editor"
      title={title}
      isOpen={isOpen}
      onClose={closeModal}
      content={content}
      footer={footer}
      isLoading={isLoading}
      loadingInFooter
    />
  );
}
