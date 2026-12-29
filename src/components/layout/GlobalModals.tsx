import React from "react";
import DirectoryDetailModal from "@/components/modals/DirectoryDetailModal";
import JoinDirectoryModal from "@/components/modals/JoinDirectoryModal";
import LoginAccountModal from "@/components/modals/LoginAccountModal";
import RegisterShopModal from "@/components/modals/RegisterShopModal";
import { useMConnect } from "@/context/MConnectContext";

export default function GlobalModals() {
  const {
    isLoginModalOpen,
    setIsLoginModalOpen,
    setAuthPromptMessage,
    isJoinModalOpen,
    setIsJoinModalOpen,
    editingMember,
    setEditingMember,
    isRegisterShopOpen,
    setIsRegisterShopOpen,
    editingShop,
    setEditingShop,
  } = useMConnect();

  return (
    <>
      {isLoginModalOpen ? (
        <LoginAccountModal
          visible={isLoginModalOpen}
          onClose={() => {
            setIsLoginModalOpen(false);
            setAuthPromptMessage(null);
          }}
        />
      ) : null}

      {isJoinModalOpen ? (
        <JoinDirectoryModal
          visible={isJoinModalOpen}
          editingMember={editingMember}
          onClose={() => {
            setIsJoinModalOpen(false);
            setEditingMember(null);
            setAuthPromptMessage(null);
          }}
        />
      ) : null}

      {isRegisterShopOpen ? (
        <RegisterShopModal
          visible={isRegisterShopOpen}
          editingShop={editingShop}
          onClose={() => {
            setIsRegisterShopOpen(false);
            setEditingShop(null);
          }}
        />
      ) : null}

      <DirectoryDetailModal />
    </>
  );
}
