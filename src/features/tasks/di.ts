import { DummyData } from "@/src/core/data/dummyData";
import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { RobleClient } from "@/src/core/roble/RobleClient";
import { TaskInMemoryDataSource } from "./data/datasources/TaskInMemoryDataSource";
import { TaskRemoteDataSource } from "./data/datasources/TaskRemoteDataSource";
import { TaskRepositoryImpl } from "./data/repositories/TaskRepositoryImpl";

// Las dependencias de la feature `tasks` (responsable: D). El repositorio de
// tareas escribe los contadores de las estancias a través de `MembersRepository`;
// se arma la primera vez que se pide, así no depende del orden de registro.

export function registerTasks(c: Container, client: RobleClient): void {
  c.provide(TOKENS.TaskRepo, () => new TaskRepositoryImpl(new TaskRemoteDataSource(client), c.resolve(TOKENS.MembersRepo)));
}

export function registerTasksLocal(c: Container, data: DummyData): void {
  c.provide(TOKENS.TaskRepo, () => new TaskRepositoryImpl(new TaskInMemoryDataSource(data), c.resolve(TOKENS.MembersRepo)));
}
