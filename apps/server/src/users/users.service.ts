import { Injectable } from '@nestjs/common';
import type { CreateUserOutput, GetUserOutput } from './users.schema';

export type CreateUserInput = { username: string; email: string };

@Injectable()
export class UsersService {
  findById(id: string): GetUserOutput {
    return {
      id,
      name: 'John Doe',
    };
  }

  create(data: CreateUserInput): CreateUserOutput {
    return { id: '1', ...data };
  }
}
