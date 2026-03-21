import { Injectable } from '@nestjs/common';

export type CreateUserInput = { username: string; email: string };

@Injectable()
export class UsersService {
  findById(id: string) {
    return { id, name: 'John Doe' };
  }

  create(data: CreateUserInput) {
    return { id: '1', ...data };
  }
}
