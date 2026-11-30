import type { AuthRepository } from "@/src/features/auth/domain/repositories/AuthRepository";
import type { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import type { FileRepository } from "@/src/features/files/domain/repositories/FileRepository";
import type { FollowRepository } from "@/src/features/follows/domain/repositories/FollowRepository";
import type { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import type { MembersRepository } from "@/src/features/members/domain/repositories/MembersRepository";
import type { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import type { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import type { ReviewRepository } from "@/src/features/reviews/domain/repositories/ReviewRepository";
import type { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import type { TaskRepository } from "@/src/features/tasks/domain/repositories/TaskRepository";
import type { TrustRepository } from "@/src/features/trust/domain/repositories/TrustRepository";
import type { RobleClient } from "../roble/RobleClient";
import { token } from "./token";

// Un token por dependencia del contenedor, con el tipo que entrega. Está
// completo: hay uno por cada repositorio del plan de trabajo, aunque la feature
// todavía no lo registre. Resolver uno sin registrar lanza «No provider for ...».
// Solo importa tipos de las features (`import type`, sin código): es un registro
// como la raíz de composición, y la prueba de arquitectura lo exime igual.
export const TOKENS = {
  RobleClient: token<RobleClient>("RobleClient"),
  AuthRepo: token<AuthRepository>("AuthRepo"), // A · auth
  DiscoverRepo: token<DiscoverRepository>("DiscoverRepo"), // A · discover (feed y guardados)
  JoinRequestRepo: token<JoinRequestRepository>("JoinRequestRepo"), // A · requests
  ProfileRepo: token<ProfileRepository>("ProfileRepo"), // B · profile
  TrustRepo: token<TrustRepository>("TrustRepo"), // B · trust
  ProjectRepo: token<ProjectRepository>("ProjectRepo"), // C · projects
  InvitationRepo: token<InvitationRepository>("InvitationRepo"), // C · invitations
  MembersRepo: token<MembersRepository>("MembersRepo"), // D · members
  TaskRepo: token<TaskRepository>("TaskRepo"), // D · tasks
  FollowRepo: token<FollowRepository>("FollowRepo"), // follows
  FileRepo: token<FileRepository>("FileRepo"), // files (bucket de Roble)
  ReviewRepo: token<ReviewRepository>("ReviewRepo"), // reviews (reseñas del creador al equipo)
} as const;
