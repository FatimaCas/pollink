import { useCallback, useEffect, useRef, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { FileRepository, ImageToUpload } from "@/src/features/files/domain/repositories/FileRepository";
import { pickImage } from "@/src/features/files/presentation/pickImage";
import { isDirectUrl } from "@/src/core/utils/fileRef";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import { cleanLabels, draftError, isOpen, isOwnedBy, Project, ProjectDraft } from "../../domain/entities/Project";
import { ProjectRepository } from "../../domain/repositories/ProjectRepository";

type LabelField = "jobs" | "skills";

const ALREADY_THERE: Record<LabelField, string> = {
  jobs: "Esa carrera ya está en la lista.",
  skills: "Ese conocimiento ya está en la lista.",
};

const sameDraft = (a: ProjectDraft, b: ProjectDraft) =>
  a.title === b.title &&
  a.description === b.description &&
  a.jobs.join("\n") === b.jobs.join("\n") &&
  a.skills.join("\n") === b.skills.join("\n");

const draftOf = (project: Project): ProjectDraft => ({
  title: project.title,
  description: project.description,
  jobs: project.jobs,
  skills: project.skills,
});

// La ficha de un proyecto (C4): «Progreso» e «Info. básica». La info básica es
// un borrador que solo el creador edita y guarda de una vez, mientras el
// proyecto siga abierto. El creador también lo cierra desde aquí (C5).
export function useProjectInfoViewModel(projectId: string) {
  const projects = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const files = useInject<FileRepository>(TOKENS.FileRepo);
  const requests = useInject<JoinRequestRepository>(TOKENS.JoinRequestRepo);
  const { user } = useSession();
  const show = useSnackbar();
  const userId = user?.userId ?? null;

  const [project, setProject] = useState<Project | null>(null);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [draft, setDraft] = useState<ProjectDraft>({ title: "", description: "", jobs: [], skills: [] });
  // Cambio de foto sin guardar: una nueva (aún sin subir) o quitar la actual.
  const [newPhoto, setNewPhoto] = useState<ImageToUpload | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  // Lo último que el servidor dijo, ya como borrador: sirve para saber si la
  // persona tiene cambios sin guardar. Recargar al volver a la pantalla no debe
  // pisarlos.
  const baseline = useRef<ProjectDraft | null>(null);

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const found = await projects.getProject(projectId);
        if (cancelled) return;
        if (!found) {
          setProject(null);
          setError("Este proyecto ya no existe.");
          return;
        }
        // El aviso de solicitudes es del creador y no es crítico.
        const pending = isOwnedBy(found, userId) ? await requests.pendingCount(projectId).catch(() => 0) : 0;
        if (cancelled) return;
        setProject(found);
        const fresh = draftOf(found);
        const previous = baseline.current;
        baseline.current = fresh;
        // Con cambios sin guardar (el borrador ya no es lo que había) se conserva
        // lo que la persona escribió; si no, se pone lo nuevo del servidor.
        setDraft((current) => (previous !== null && !sameDraft(current, previous) ? current : fresh));
        setPendingRequests(pending);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(messageOf(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projects, requests, projectId, userId, version]);

  const isOwner = project !== null && isOwnedBy(project, userId);
  const canEdit = isOwner && project !== null && isOpen(project);
  const dirty =
    project !== null &&
    (newPhoto !== null ||
      photoRemoved ||
      draft.title !== project.title ||
      draft.description !== project.description ||
      draft.jobs.join("\n") !== project.jobs.join("\n") ||
      draft.skills.join("\n") !== project.skills.join("\n"));

  const setTitle = (title: string) => setDraft((d) => ({ ...d, title }));
  const setDescription = (description: string) => setDraft((d) => ({ ...d, description }));

  // Agrega una carrera o un conocimiento al borrador. Devuelve el porqué si no
  // entró o null.
  const addLabel = (field: LabelField, raw: string): string | null => {
    if (raw.trim() === "") return null;
    const next = cleanLabels([...draft[field], raw]);
    if (next.length === draft[field].length) return ALREADY_THERE[field];
    setDraft((d) => ({ ...d, [field]: next }));
    return null;
  };
  const removeLabel = (field: LabelField, index: number) =>
    setDraft((d) => ({ ...d, [field]: d[field].filter((_, i) => i !== index) }));

  const choosePhoto = async () => {
    try {
      const picked = await pickImage("projects");
      if (!picked) return;
      setNewPhoto(picked);
      setPhotoRemoved(false);
    } catch (e) {
      show(`No se pudo abrir la galería. ${messageOf(e)}`, { error: true });
    }
  };
  const removePhoto = () => {
    setNewPhoto(null);
    setPhotoRemoved(project?.imageUrl != null);
  };

  const discard = () => {
    setNewPhoto(null);
    setPhotoRemoved(false);
    if (project) {
      baseline.current = draftOf(project);
      setDraft(draftOf(project));
    }
    setSaveError(null);
  };

  // Guarda la info básica. `true` si se guardó.
  const save = async () => {
    if (!project || !canEdit || saving) return false;
    const invalid = draftError(draft);
    if (invalid) {
      setSaveError(invalid);
      return false;
    }
    setSaving(true);
    setSaveError(null);
    let uploaded: string | undefined;
    try {
      // Sube la nueva foto antes de guardar; si guardar falla, se borra. La
      // anterior se borra solo cuando ya no la usa nadie (best effort).
      if (newPhoto) uploaded = await files.uploadImage(newPhoto);
      const imageRef = uploaded ?? (photoRemoved ? null : undefined);
      const updated = await projects.updateBasicInfo({ projectId, draft: { ...draft, imageRef } });
      if (imageRef !== undefined && project.imageUrl && !isDirectUrl(project.imageUrl)) {
        await files.remove(project.imageUrl).catch(() => undefined);
      }
      setNewPhoto(null);
      setPhotoRemoved(false);
      setProject(updated);
      baseline.current = draftOf(updated);
      setDraft(draftOf(updated));
      show("Guardamos los cambios del proyecto.");
      return true;
    } catch (e) {
      if (uploaded) await files.remove(uploaded).catch(() => undefined);
      setSaveError(messageOf(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Cierra el proyecto (C5): irreversible, solo el creador y solo si sigue
  // abierto. Quienes ya colaboran siguen en él. `true` si quedó cerrado.
  const close = async () => {
    if (!project || !isOwner || !isOpen(project) || closing) return false;
    setClosing(true);
    try {
      const closed = await projects.closeProject(projectId);
      setProject(closed);
      baseline.current = draftOf(closed);
      setDraft(draftOf(closed));
      setSaveError(null);
      show(`«${closed.title}» ya no recibe solicitudes ni invitaciones.`);
      return true;
    } catch (e) {
      show(`No se pudo cerrar el proyecto. ${messageOf(e)}`, { error: true });
      return false;
    } finally {
      setClosing(false);
    }
  };

  return {
    project,
    pendingRequests,
    canClose: isOwner && project !== null && isOpen(project),
    closing,
    close,
    loading,
    error,
    reload,
    isOwner,
    canEdit,
    draft,
    dirty,
    saving,
    saveError,
    newPhoto,
    photoRemoved,
    choosePhoto,
    removePhoto,
    setTitle,
    setDescription,
    addLabel,
    removeLabel,
    discard,
    save,
  };
}
