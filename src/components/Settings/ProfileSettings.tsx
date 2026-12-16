import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import useAuth from "../../hooks/useAuth";
import {
  uploadProfileImageToServer,
  useChangeMyPassword,
  useUpdateMyProfile,
} from "../../lib/profileApi";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Hosted preset avatars (must match the BE allowlist exactly). */
const PRESET_AVATARS = [
  "https://res.cloudinary.com/dvwmhlyd6/image/upload/v1797102145/pp2_iuxfof.jpg",
  "https://res.cloudinary.com/dvwmhlyd6/image/upload/v1797102145/pp4_raeltr.jpg",
  "https://res.cloudinary.com/dvwmhlyd6/image/upload/v1797102145/pp1_eszlw7.jpg",
  "https://res.cloudinary.com/dvwmhlyd6/image/upload/v1797102145/pp5_ntfn5t.jpg",
  "https://res.cloudinary.com/dvwmhlyd6/image/upload/v1797102145/pp3_z7qnma.jpg",
];

/** Mirrors the BE signup/password rules exactly. */
const newPasswordError = (pw: string): string | null => {
  if (pw.length < 8) return "New password must be at least 8 characters.";
  if (!/[A-Z]/.test(pw))
    return "New password must contain at least one uppercase letter.";
  if (!/[0-9]/.test(pw)) return "New password must contain at least one number.";
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(pw))
    return "New password must contain at least one special character.";
  return null;
};

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-primary_one dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 disabled:opacity-60";

/**
 * My Profile settings: editable name + Cloudinary profile photo
 * (signed direct upload; secret stays on the server), read-only email,
 * and change-password. Sidebar avatar/name refresh via ["user"] invalidation.
 */
const ProfileSettings: React.FC = () => {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const updateProfile = useUpdateMyProfile(user?._id);
  const changePassword = useChangeMyPassword();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Sync displayed name when the server user changes (e.g. after save).
  const username = user?.username;
  useEffect(() => {
    if (username) setName(username);
  }, [username]);

  // Reflect the saved preset avatar when the server user changes.
  const savedImage = user?.profileImage;
  useEffect(() => {
    if (savedImage && PRESET_AVATARS.includes(savedImage)) {
      setSelectedPreset(savedImage);
    }
  }, [savedImage]);

  // Revoke preview object URLs on change/unmount.
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const onPickFile = (selected: File | undefined) => {
    setFileError(null);
    if (!selected) return;
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setFileError("Only JPG, PNG or WebP images are supported.");
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      setFileError("Image must be at most 5 MB.");
      return;
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setSelectedPreset(null);
  };

  const handleSaveAvatar = async () => {
    if (!selectedPreset) return;
    setSavingAvatar(true);
    try {
      // No upload involved: the preset URL is allowlisted server-side.
      await updateProfile.mutateAsync({ profileImage: selectedPreset });
      toast.success("Avatar saved!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save avatar.",
      );
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name must not be empty.");
      return;
    }
    if (trimmed.length > 50) {
      toast.error("Name must be at most 50 characters.");
      return;
    }
    setSaving(true);
    try {
      // Photo first: the backend validates, uploads to Cloudinary and saves
      // it on the user record; then persist the (possibly new) name.
      if (file) {
        await uploadProfileImageToServer(file);
      }
      await updateProfile.mutateAsync({ username: trimmed });
      setFile(null);
      setPreviewUrl(null);
      toast.success("Profile updated successfully!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordError(null);
    if (!currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    const validation = newPasswordError(newPassword);
    if (validation) {
      setPasswordError(validation);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(
        "Password changed successfully. Other sessions have been signed out.",
      );
    } catch (error) {
      setPasswordError(
        error instanceof Error ? error.message : "Failed to change password.",
      );
    }
  };

  const avatarSrc = previewUrl || selectedPreset || user?.profileImage || null;
  const initial = (name.trim() || user?.username || "?").charAt(0).toUpperCase();

  return (
    <div className="mt-3 grid gap-3 xl:grid-cols-2">
      {/* ---------- Profile information ---------- */}
      <div className="ds-card p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-800 dark:text-gray-100">
          <Icon icon="mdi:account-circle-outline" className="text-primary_one" />
          My Profile
        </h2>

        <div className="mt-4 flex items-center gap-4">
          <div className="relative shrink-0">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt="Profile"
                className="h-20 w-20 rounded-full object-cover ring-2 ring-primary_one/50"
              />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-primary_one to-primary_one/60 text-2xl font-bold text-[color:var(--primary-contrast)] ring-2 ring-primary_one/50">
                {initial}
              </span>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change profile photo"
              title="Change profile photo (JPG, PNG or WebP, max 5 MB)"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary_one text-[color:var(--primary-contrast)] shadow transition hover:opacity-90"
            >
              <Icon icon="mdi:camera-outline" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                onPickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-gray-900 dark:text-white">
              {user?.username ?? "—"}
            </p>
            <p className="truncate text-xs text-gray-500 dark:text-gray-400">
              {user?.email ?? "—"}
            </p>
            <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">
              JPG, PNG or WebP · max 5 MB
            </p>
          </div>
        </div>

        {fileError && (
          <p className="mt-3 rounded-xl bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-600 dark:bg-neutral-900/20 dark:text-neutral-300">
            {fileError}
          </p>
        )}
        {file && !fileError && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <Icon icon="mdi:check-circle-outline" /> New photo previewed —
            press Save Profile to apply.
          </p>
        )}

        {/* ---------- Choose preset avatar ---------- */}
        <div className="mt-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
            <Icon icon="mdi:account-box-outline" className="text-primary_one" />
            Choose Avatar
            <span className="font-normal text-gray-400">
              — or upload your own photo above
            </span>
          </p>
          <div className="mt-2.5 grid grid-cols-5 gap-2 sm:gap-2.5" role="radiogroup" aria-label="Preset avatars">
            {PRESET_AVATARS.map((url, i) => {
              const selected = selectedPreset === url;
              return (
                <button
                  key={url}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`Preset avatar ${i + 1}`}
                  onClick={() => {
                    setSelectedPreset(url);
                    setFile(null);
                    setPreviewUrl(null);
                    setFileError(null);
                  }}
                  className={`relative aspect-square overflow-hidden rounded-2xl transition duration-200 hover:scale-[1.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one ${
                    selected
                      ? "ring-[3px] ring-primary_one ring-offset-2 dark:ring-offset-gray-900"
                      : "ring-1 ring-gray-200 hover:ring-primary_one/50 dark:ring-gray-700"
                  }`}
                >
                  <img
                    src={url}
                    alt={`Preset avatar ${i + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  {selected && (
                    <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary_one text-[color:var(--primary-contrast)] shadow">
                      <Icon icon="mdi:check-bold" className="text-xs" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void handleSaveAvatar()}
            disabled={
              !selectedPreset ||
              selectedPreset === user?.profileImage ||
              savingAvatar
            }
            className="ds-btn-ghost mt-3 disabled:opacity-50"
          >
            {savingAvatar ? (
              <Icon icon="mdi:loading" className="animate-spin" />
            ) : (
              <Icon icon="mdi:account-check-outline" />
            )}
            Save Avatar
          </button>
          {selectedPreset && selectedPreset !== user?.profileImage && (
            <p className="mt-2 text-[11px] text-gray-400 dark:text-gray-500">
              Previewing your pick above — press Save Avatar to apply it
              everywhere.
            </p>
          )}
        </div>

        <label className="mt-4 block text-xs font-semibold text-gray-600 dark:text-gray-300">
          Full name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            placeholder="Your name"
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <label className="mt-3 block text-xs font-semibold text-gray-600 dark:text-gray-300">
          Email{" "}
          <span className="font-normal text-gray-400">(cannot be changed)</span>
          <input
            value={user?.email ?? ""}
            readOnly
            disabled
            aria-readonly="true"
            className={`${inputClass} mt-1.5 cursor-not-allowed bg-gray-50 dark:bg-gray-800/50`}
          />
        </label>

        <button
          type="button"
          onClick={() => void handleSaveProfile()}
          disabled={saving || updateProfile.isPending}
          className="ds-btn-primary mt-4 disabled:opacity-50"
        >
          {saving ? (
            <Icon icon="mdi:loading" className="animate-spin" />
          ) : (
            <Icon icon="mdi:content-save-outline" />
          )}
          Save Profile
        </button>
      </div>

      {/* ---------- Change password ---------- */}
      <div className="ds-card p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-800 dark:text-gray-100">
          <Icon icon="mdi:lock-reset" className="text-primary_one" />
          Change Password
        </h2>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          At least 8 characters with an uppercase letter, a number and a
          special character. Other sessions will be signed out after the
          change.
        </p>

        <label className="mt-3 block text-xs font-semibold text-gray-600 dark:text-gray-300">
          Current password
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            className={`${inputClass} mt-1.5`}
          />
        </label>
        <label className="mt-3 block text-xs font-semibold text-gray-600 dark:text-gray-300">
          New password
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            className={`${inputClass} mt-1.5`}
          />
        </label>
        <label className="mt-3 block text-xs font-semibold text-gray-600 dark:text-gray-300">
          Confirm new password
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            className={`${inputClass} mt-1.5`}
          />
        </label>

        {passwordError && (
          <p className="mt-3 rounded-xl bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-600 dark:bg-neutral-900/20 dark:text-neutral-300">
            {passwordError}
          </p>
        )}

        <button
          type="button"
          onClick={() => void handleChangePassword()}
          disabled={changePassword.isPending}
          className="ds-btn-primary mt-4 disabled:opacity-50"
        >
          {changePassword.isPending ? (
            <Icon icon="mdi:loading" className="animate-spin" />
          ) : (
            <Icon icon="mdi:key-variant" />
          )}
          Change Password
        </button>
      </div>
    </div>
  );
};

export default ProfileSettings;
