import type { Group } from "../../../../types/api/users";
import type { useKnowledgeUpload } from "../../hooks/useKnowledgeUpload";
import { UploadModal } from "../UploadModal/UploadModal";
import { PermissionPicker } from "../PermissionPicker/PermissionPicker";

export function KnowledgeUpload({
  form,
  allGroups,
  isAdmin,
  onSelect,
}: {
  form: ReturnType<typeof useKnowledgeUpload>;
  allGroups: Group[];
  isAdmin: boolean;
  onSelect: (id: string) => void;
}) {
  const {
    file,
    setFile,
    title,
    setTitle,
    versionNote,
    setVersionNote,
    busy,
    upload,
    setUpload,
    sameTitle,
    uploadMode,
    setUploadMode,
    submitUpload,
    uploadGraph,
    setUploadGraph,
    contentMatches,
    visibility,
    setVisibility,
    shareGroups,
    setShareGroups,
  } = form;
  if (!upload) return null;
  return (
    <UploadModal
      file={file}
      title={title}
      versionNote={versionNote}
      busy={busy}
      replaceTarget={upload.replaceTarget}
      sameTitle={sameTitle}
      mode={uploadMode}
      onModeChange={setUploadMode}
      onFileChange={setFile}
      onTitleChange={setTitle}
      onVersionNoteChange={setVersionNote}
      onClose={() => setUpload(null)}
      onSubmit={() => void submitUpload()}
      graph={uploadGraph}
      onGraphChange={setUploadGraph}
      matches={contentMatches}
      onOpenExisting={(documentId) => {
        setUpload(null);
        onSelect(documentId);
      }}
      permission={
        <PermissionPicker
          visibility={visibility}
          groups={shareGroups}
          allGroups={allGroups}
          isAdmin={isAdmin}
          onChange={(nextVisibility, nextGroups) => {
            setVisibility(nextVisibility);
            setShareGroups(nextGroups);
          }}
        />
      }
    />
  );
}
