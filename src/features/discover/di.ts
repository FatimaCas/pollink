import { DummyData } from "@/src/core/data/dummyData";
import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { RobleClient } from "@/src/core/roble/RobleClient";
import { seedDemoProjects } from "./data/demoProjects";
import { DiscoverInMemoryDataSource } from "./data/datasources/DiscoverInMemoryDataSource";
import { DiscoverRemoteDataSource } from "./data/datasources/DiscoverRemoteDataSource";
import { DiscoverRepositoryImpl } from "./data/repositories/DiscoverRepositoryImpl";

// Las dependencias de la feature `discover` (responsable: A).

export function registerDiscover(c: Container, client: RobleClient): void {
  c.register(TOKENS.DiscoverRepo, new DiscoverRepositoryImpl(new DiscoverRemoteDataSource(client)));
}

export function registerDiscoverLocal(c: Container, data: DummyData): void {
  seedDemoProjects(data);
  c.register(TOKENS.DiscoverRepo, new DiscoverRepositoryImpl(new DiscoverInMemoryDataSource(data)));
}
