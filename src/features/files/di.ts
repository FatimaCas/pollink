import { DummyData } from "@/src/core/data/dummyData";
import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { RobleClient } from "@/src/core/roble/RobleClient";
import { FileInMemoryDataSource } from "./data/datasources/FileInMemoryDataSource";
import { FileRemoteDataSource } from "./data/datasources/FileRemoteDataSource";
import { FileRepositoryImpl } from "./data/repositories/FileRepositoryImpl";

// Las dependencias de la feature `files`.

export function registerFiles(c: Container, client: RobleClient): void {
  c.register(TOKENS.FileRepo, new FileRepositoryImpl(new FileRemoteDataSource(client)));
}

export function registerFilesLocal(c: Container, data: DummyData): void {
  c.register(TOKENS.FileRepo, new FileRepositoryImpl(new FileInMemoryDataSource(data)));
}
