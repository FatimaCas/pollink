import { DummyData } from "@/src/core/data/dummyData";
import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { RobleClient } from "@/src/core/roble/RobleClient";
import { ReviewInMemoryDataSource } from "./data/datasources/ReviewInMemoryDataSource";
import { ReviewRemoteDataSource } from "./data/datasources/ReviewRemoteDataSource";
import { ReviewRepositoryImpl } from "./data/repositories/ReviewRepositoryImpl";

// Las dependencias de la feature `reviews` (reseñas del creador al equipo).

export function registerReviews(c: Container, client: RobleClient): void {
  c.register(TOKENS.ReviewRepo, new ReviewRepositoryImpl(new ReviewRemoteDataSource(client)));
}

export function registerReviewsLocal(c: Container, data: DummyData): void {
  c.register(TOKENS.ReviewRepo, new ReviewRepositoryImpl(new ReviewInMemoryDataSource(data)));
}
