import { useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { EMPTY_OPTIONS, FilterOptions, keepOffered, NO_FILTER, ProjectFilter, toggleKey } from "../../domain/entities/ProjectFilter";
import { DiscoverRepository } from "../../domain/repositories/DiscoverRepository";

// Un filtro puesto, tal como se lista en la hoja para poder quitarlo.
export interface ActiveFilter {
  kind: "career" | "skill" | "open";
  key: string;
  label: string;
}

// El estado de la hoja de filtros: un borrador que solo se aplica con el botón
// primario, las opciones de cada grupo y cuántos proyectos dará el borrador
// antes de aplicarlo. Vive mientras la hoja está abierta (se monta al abrirla),
// así que cerrarla descarta el borrador y abrirla parte de lo aplicado.
//
// Se pueden elegir varias carreras y varias habilidades. Quitar una carrera solo
// suelta las habilidades que ya no ofrece ninguna de las que quedan.
//
// `text` es lo escrito en la búsqueda de Explorar: el conteo lo tiene en cuenta.
export function useFilterSheetViewModel(applied: ProjectFilter, text = "") {
  const repo = useInject<DiscoverRepository>(TOKENS.DiscoverRepo);
  const [draft, setDraft] = useState<ProjectFilter>(applied);
  const [options, setOptions] = useState<FilterOptions>(EMPTY_OPTIONS);
  // El conteo lleva la clave del borrador al que pertenece: uno viejo no se muestra.
  const [counted, setCounted] = useState<{ key: string; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { careers, skills, onlyOpen } = draft;
  // Claves estables para los efectos: las listas cambian de identidad en cada edición.
  const careersKey = careers.join(",");
  const draftKey = `${careersKey}|${skills.join(",")}|${onlyOpen}`;

  // Las habilidades dependen de las carreras, y las dos del «solo abiertos».
  useEffect(() => {
    let cancelled = false;
    repo
      .filterOptions({ careers: careersKey ? careersKey.split(",") : [], onlyOpen })
      .then((loaded) => {
        if (cancelled) return;
        setOptions(loaded);
        setError(null);
        // Lo que ya no se ofrece se suelta; lo demás se queda.
        setDraft((d) => keepOffered(d, loaded));
      })
      .catch((e) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [repo, careersKey, onlyOpen]);

  useEffect(() => {
    let cancelled = false;
    const [c, s] = draftKey.split("|");
    const filter = { careers: c ? c.split(",") : [], skills: s ? s.split(",") : [], onlyOpen };
    repo
      .searchPage({ text, filter, limit: 1, offset: 0 })
      .then((page) => !cancelled && setCounted({ key: draftKey, total: page.total }))
      .catch(() => !cancelled && setCounted(null));
    return () => {
      cancelled = true;
    };
  }, [repo, text, onlyOpen, draftKey]);

  // La etiqueta visible de una clave; si las opciones aún no llegan, la clave.
  const labelOf = (kind: "career" | "skill", key: string) =>
    (kind === "career" ? options.careers : options.skills).find((o) => o.key === key)?.label ?? key;

  const active: ActiveFilter[] = [
    ...careers.map((key) => ({ kind: "career" as const, key, label: labelOf("career", key) })),
    ...skills.map((key) => ({ kind: "skill" as const, key, label: labelOf("skill", key) })),
    ...(onlyOpen ? [{ kind: "open" as const, key: "open", label: "Solo abiertos" }] : []),
  ];

  return {
    draft,
    options,
    active,
    resultCount: counted?.key === draftKey ? counted.total : null,
    error,
    toggleCareer: (key: string) => setDraft((d) => ({ ...d, careers: toggleKey(d.careers, key) })),
    toggleSkill: (key: string) => setDraft((d) => ({ ...d, skills: toggleKey(d.skills, key) })),
    setOnlyOpen: (value: boolean) => setDraft((d) => ({ ...d, onlyOpen: value })),
    // Quita un solo filtro de la lista de activos.
    remove: (filter: ActiveFilter) =>
      setDraft((d) =>
        filter.kind === "career"
          ? { ...d, careers: d.careers.filter((k) => k !== filter.key) }
          : filter.kind === "skill"
            ? { ...d, skills: d.skills.filter((k) => k !== filter.key) }
            : { ...d, onlyOpen: false },
      ),
    clear: () => setDraft(NO_FILTER),
  };
}
