# Flujos de Descubrimiento e Inscripción: mapa de archivos

Referencia: Imker (Flutter, `design-thinking/app/lib`) → Pollink (React Native, `pollink/src`).
Rutas relativas a esas carpetas.

## 1. Descubrimiento (feed, filtros, guardar)

| Pieza | Imker | Pollink |
|---|---|---|
| Registro DI | `features/discover/discover_dependencies.dart`, `routes/app_pages.dart` (`HomeBinding`) | `features/discover/di.ts` |
| Pestaña / host | `features/home/ui/pages/home_page.dart` (IndexedStack) | `navigation/RootNavigator.tsx` (Tab `Discover`) |
| Pantalla feed | `features/discover/ui/pages/discover_page.dart` (PageView vertical, swipe) | `features/discover/presentation/screens/DiscoverScreen.tsx` (FlatList) |
| ViewModel feed | `features/discover/ui/viewmodels/discover_controller.dart` | `features/discover/presentation/viewmodels/useDiscoverViewModel.ts` |
| Tarjeta | `features/discover/ui/widgets/project_card.dart` | `features/discover/presentation/components/ProjectCard.tsx` |
| Botón guardar según relación | `project_card.dart` (`_FavoriteButton`, usa `relationOf`) | — (la tarjeta solo sabe si está guardado) |
| Lógica guardar / quitar | `features/projects/ui/viewmodels/user_projects_controller.dart` (`toggleSaveProject`, `isSaved`, `relationOf`) | `useDiscoverViewModel.ts` (`toggleSaved`) |
| Filtros: modelo | `features/discover/domain/models/project_filter.dart`, `filter_option.dart`, `project_page.dart` | `features/discover/domain/entities/ProjectFilter.ts` |
| Filtros: regla en memoria | `features/discover/domain/project_filter_index.dart` | `ProjectFilter.ts` (`matchesFilter`) + `data/datasources/DiscoverInMemoryDataSource.ts` |
| Filtros: UI | **No existe** (el controller tiene `setCareer/setSkill/setOnlyOpen`, sin llamadas) | En Explorar: `presentation/components/FilterButton.tsx`, `FilterSheet.tsx`, `viewmodels/useFilterSheetViewModel.ts` (Descubrir ya no filtra) |
| Modo de feed («Para ti») | — | `domain/entities/FeedMode.ts`, `presentation/components/FeedModePicker.tsx` |
| Contrato repo | `features/discover/domain/repositories/i_discover_repository.dart` | `features/discover/domain/repositories/DiscoverRepository.ts` |
| Repo remoto | `features/discover/data/roble_discover_repository.dart` | `data/repositories/DiscoverRepositoryImpl.ts` + `data/datasources/DiscoverRemoteDataSource.ts` |
| Repo en memoria | `features/discover/data/local_discover_repository.dart` | `data/datasources/DiscoverInMemoryDataSource.ts` |
| Guardados (persistencia) | `features/projects/domain/repositories/i_project_repository.dart` (`saveProject`, `unsaveProject`, `getSavedProjectIds`) → `projects/data/repositories/project_repository.dart` → `projects/data/datasources/roble_project_data_source.dart` (`createSaved`, `deleteSaved`, `readSavedByUser`) | `DiscoverRepository.ts` (`save`, `unsave`, `savedIds`, `savedProjects`) |
| Lista de guardados | `features/projects/ui/pages/other_projects_page.dart` (sección «Guardados», con botón «Aplicar») dentro de `projects_page.dart` | `presentation/components/SavedProjectsView.tsx` + `viewmodels/useSavedProjectsViewModel.ts`, montado en `projects/presentation/screens/ProjectsScreen.tsx` (segmento «Guardados») |
| Consultas guardadas | `proyectos_filtrados`, `opciones_filtros_proyectos` (`docs/db/saved_queries.sql`) | `roble_queries/proyectos_filtrados.sql`, `opciones_filtros_proyectos.sql`; nombres en `core/roble/tables.ts` |
| Limpieza al cerrar sesión | `auth/ui/viewmodels/authentication_controller.dart` (`DiscoverController.clear()`) | `DiscoverScreen.tsx` (remonta con `key` = usuario) |
| Spec | `plan-finalizacion-imker/04-especificacion-filtros.md` | — |
| Tests | `test/features/discover/**` | `__tests__/{unit,component}/discover/**`, `__tests__/support/discoverFixtures.ts` |

## 2. Inscripción (postularse a un proyecto)

| Paso | Imker | Pollink |
|---|---|---|
| Detalle del proyecto (entrada principal) | `features/projects/ui/pages/project_detail_page.dart` (botón «¡Quiero colaborar!»; abierto con `Get.to` desde «Leer más») | `features/projects/presentation/screens/ProjectDetailScreen.tsx` (botón «Solicitar unirme») + `viewmodels/useProjectDetailViewModel.ts` |
| Entrada secundaria | `other_projects_page.dart` (botón «Aplicar» en Guardados) | — |
| Relación persona-proyecto | `user_projects_controller.dart` (`relationOf`), `projects/domain/models/project_relation.dart` | `projects/domain/entities/ProjectRelation.ts` |
| Proyecto cerrado | `projects/ui/widgets/closed_project_banner.dart` | `projects/presentation/components/ClosedProjectBanner.tsx` |
| Portón de invitado | `auth/ui/widgets/account_required_prompt.dart` (extensión `.guarded`) | `auth/presentation/components/AccountRequiredDialog.tsx` (usado desde `ApplyToProject.tsx`) |
| Orquestación | `showConfirmApplicationDialog` en `confirm_application_dialog.dart` | `requests/presentation/components/ApplyToProject.tsx` + `viewmodels/useApplyViewModel.ts` |
| Diálogo de confirmación | `projects/ui/widgets/confirm_application_dialog.dart` | `requests/presentation/components/ConfirmApplicationDialog.tsx` |
| Envío | `user_projects_controller.dart` (`applyToProject`: crea solicitud y además guarda el proyecto) | `useApplyViewModel.ts` (`confirm`: revisa membresía y llama `apply`) |
| Contrato repo | `i_project_repository.dart` (`createJoinRequest`, `getJoinRequestsByUser`) | `requests/domain/repositories/JoinRequestRepository.ts` (`apply`) |
| Repo | `project_repository.dart` (`createJoinRequest`, `_assertOpen`, `_assertCanApply`) | `requests/data/repositories/JoinRequestRepositoryImpl.ts` |
| Datasource | `projects/data/datasources/i_project_data_source.dart`, `roble_project_data_source.dart`, `in_memory_project_data_source.dart` (`createJoinRequest`) | `requests/data/datasources/JoinRequestDataSource.ts`, `JoinRequestRemoteDataSource.ts`, `JoinRequestInMemoryDataSource.ts` |
| Entidad | `projects/domain/models/project_join_request.dart` | `requests/domain/entities/JoinRequest.ts` |
| Confirmación final | `features/discover/ui/pages/collaboration_done_page.dart` (sobre `core/widgets/operation_done_page.dart`) | `discover/presentation/screens/ApplicationSentScreen.tsx` + `viewmodels/useApplicationSentViewModel.ts` (ruta `ApplicationSent` en `navigation/types.ts`) |
| Seguimiento «Pendientes» | `other_projects_page.dart` (sección «Pendientes») ← `user_projects_controller.dart` (`fetchUserApplications`, `pendingProjects`) | **No existe** (la pantalla de enviada menciona «Mis solicitudes», que no está implementada) |
| DI | `projects/projects_dependencies.dart` | `requests/di.ts` |
| Tests | `test/features/projects/**` | `__tests__/unit/requests/{useApplyViewModel,joinRequestRepository}.test.*`, `__tests__/component/projectScreens.test.tsx`, `__tests__/support/requestFixtures.ts` |

## 3. Diferencias de comportamiento observadas

1. **Feed**: Imker usa swipe vertical, una tarjeta por pantalla (precarga 3 antes del final). Pollink usa una lista con scroll continuo.
2. **Tarjeta**: la de Imker muestra carreras, imagen, título, habilidades + descripción y el botón «Leer más». La de Pollink muestra imagen, título, descripción, progreso y carreras; se toca entera para abrir.
3. **Guardar según relación**: Imker cambia el icono de la tarjeta (creador / activo / invitado / pendiente) y muestra un aviso. Pollink solo alterna el marcador.
4. **Invitado al guardar**: Imker exige cuenta (`.guarded`). Pollink abre una sesión de invitado (`ensureWritableSession`).
5. **Aviso al guardar**: Imker muestra un snackbar con «Ir a Proyectos». Pollink no muestra nada.
6. **Filtros**: Imker descarta con aviso un filtro que ya no tiene opciones, pero no tiene UI de filtros. Pollink tiene la UI, pero no esa reconciliación.
7. **Aplicar desde Guardados**: solo existe en Imker.
8. **Postularse guarda el proyecto**: en Imker sí (así aparece en «Pendientes»). En Pollink no.
9. **Lista de postulaciones pendientes**: solo existe en Imker. A Pollink le falta además `requestsByUser` en `JoinRequestRepository`.
10. **Integrantes en el detalle**: Imker muestra la lista y cada persona abre su perfil. Pollink solo muestra el número.

Notas: en Imker, `features/applications/project_applications.dart` está vacío (0 líneas) y la ruta `AppRoutes.applyToProject` no se usa.
