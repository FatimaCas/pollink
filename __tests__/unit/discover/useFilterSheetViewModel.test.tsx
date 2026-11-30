import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { FilterOptions, NO_FILTER, ProjectFilter } from "@/src/features/discover/domain/entities/ProjectFilter";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import { useFilterSheetViewModel } from "@/src/features/discover/presentation/viewmodels/useFilterSheetViewModel";
import { fake } from "../../support/fake";

const opt = (key: string, label: string, count = 1) => ({ key, label, count });
const careers = [opt("gastronomia", "Gastronomía", 2), opt("biologia", "Biología")];

// Habilidades según las carreras pedidas: Postres es de Gastronomía,
// Compostaje de Biología y Costos de las dos.
function optionsFor({ careers: picked }: { careers: string[] }): FilterOptions {
  const all = [opt("postres", "Postres"), opt("compostaje", "Compostaje"), opt("costos", "Costos")];
  if (picked.length === 0) return { careers, skills: all };
  const skills = all.filter(
    (s) => s.key === "costos" || (s.key === "postres" && picked.includes("gastronomia")) || (s.key === "compostaje" && picked.includes("biologia")),
  );
  return { careers, skills };
}

function setup(applied: ProjectFilter = NO_FILTER, repo: Partial<DiscoverRepository> = {}, text = "") {
  const searchPage = jest.fn(async ({ filter }: { filter: ProjectFilter }) => ({ projects: [], total: 5 - filter.careers.length - filter.skills.length }));
  const filterOptions = jest.fn(async (params: { careers: string[]; onlyOpen: boolean }) => optionsFor(params));
  const c = new Container().register(TOKENS.DiscoverRepo, fake<DiscoverRepository>({ searchPage, filterOptions, ...repo }, "DiscoverRepo"));
  const wrapper = ({ children }: { children: React.ReactNode }) => <DIProvider container={c}>{children}</DIProvider>;
  const hook = renderHook(() => useFilterSheetViewModel(applied, text), { wrapper });
  return { ...hook, searchPage, filterOptions };
}

test("el conteo tiene en cuenta lo escrito en la búsqueda", async () => {
  const { result, searchPage } = setup(NO_FILTER, {}, "fresas");
  await waitFor(() => expect(result.current.resultCount).toBe(5));
  expect(searchPage).toHaveBeenCalledWith({ text: "fresas", filter: NO_FILTER, limit: 1, offset: 0 });
});

test("el borrador parte de lo aplicado y carga opciones y conteo", async () => {
  const { result, filterOptions } = setup();
  await waitFor(() => expect(result.current.resultCount).toBe(5));
  expect(result.current.options.careers).toEqual(careers);
  expect(filterOptions).toHaveBeenCalledWith({ careers: [], onlyOpen: false });
  expect(result.current.active).toEqual([]);
});

test("se pueden marcar varias carreras y varias habilidades", async () => {
  const { result, filterOptions } = setup();
  await waitFor(() => expect(result.current.resultCount).toBe(5));
  act(() => result.current.toggleCareer("gastronomia"));
  act(() => result.current.toggleCareer("biologia"));
  await waitFor(() => expect(filterOptions).toHaveBeenLastCalledWith({ careers: ["gastronomia", "biologia"], onlyOpen: false }));
  act(() => result.current.toggleSkill("postres"));
  act(() => result.current.toggleSkill("compostaje"));
  expect(result.current.draft).toEqual({ careers: ["gastronomia", "biologia"], skills: ["postres", "compostaje"], onlyOpen: false });
  await waitFor(() => expect(result.current.resultCount).toBe(1));
  // Volver a tocar una la desmarca.
  act(() => result.current.toggleSkill("postres"));
  expect(result.current.draft.skills).toEqual(["compostaje"]);
});

test("la lista de activos usa las etiquetas y quitar uno deja los demás", async () => {
  const { result } = setup({ careers: ["gastronomia"], skills: ["costos"], onlyOpen: true });
  await waitFor(() => expect(result.current.active.map((f) => f.label)).toEqual(["Gastronomía", "Costos", "Solo abiertos"]));
  act(() => result.current.remove(result.current.active[0]));
  await waitFor(() => expect(result.current.active.map((f) => f.label)).toEqual(["Costos", "Solo abiertos"]));
  act(() => result.current.remove(result.current.active[1]));
  expect(result.current.draft).toEqual({ careers: [], skills: ["costos"], onlyOpen: false });
});

test("quitar una carrera solo suelta las habilidades que ya no ofrece ninguna de las que quedan", async () => {
  const { result } = setup({ careers: ["gastronomia", "biologia"], skills: ["postres", "compostaje", "costos"], onlyOpen: false });
  await waitFor(() => expect(result.current.options.skills).toHaveLength(3));
  act(() => result.current.toggleCareer("biologia"));
  // Compostaje era solo de Biología; Postres y Costos siguen.
  await waitFor(() => expect(result.current.draft.skills).toEqual(["postres", "costos"]));
  expect(result.current.draft.careers).toEqual(["gastronomia"]);
});

test("«solo abiertos» cambia las opciones y «limpiar» lo quita todo", async () => {
  const { result, filterOptions } = setup({ careers: ["gastronomia"], skills: [], onlyOpen: false });
  await waitFor(() => expect(result.current.resultCount).toBe(4));
  act(() => result.current.setOnlyOpen(true));
  await waitFor(() => expect(filterOptions).toHaveBeenLastCalledWith({ careers: ["gastronomia"], onlyOpen: true }));
  act(() => result.current.clear());
  expect(result.current.draft).toEqual(NO_FILTER);
});

test("si no se pueden cargar las opciones lo dice, y el conteo queda sin dato", async () => {
  const { result } = setup(NO_FILTER, {
    filterOptions: async () => {
      throw new Error("sin red");
    },
    searchPage: async () => {
      throw new Error("x");
    },
  });
  await waitFor(() => expect(result.current.error).toBe("sin red"));
  expect(result.current.resultCount).toBeNull();
});
