import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, Module } from '@nestjs/common';
import * as request from 'supertest';
import { TRPCModule } from 'nestjs-trpc';
import { AppContext } from '../src/trpc/app.context';
import { ProtectedMiddleware } from '../src/trpc/protected.middleware';
import { UsersRouter } from '../src/users/users.router';
import { UsersService } from '../src/users/users.service';

@Module({
  imports: [TRPCModule.forRoot({ context: AppContext })],
  providers: [AppContext, ProtectedMiddleware, UsersService, UsersRouter],
})
class TestAppModule {}

describe('tRPC auth behavior (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [TestAppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows public users.getUser query', () => {
    return request(app.getHttpServer())
      .get('/trpc/users.getUser?input=%7B%22id%22%3A%221%22%7D')
      .expect(200)
      .expect({
        result: {
          data: {
            id: '1',
            name: { firstName: 'John', lastName: 'Doe' },
          },
        },
      });
  });

  it('blocks users.createUser mutation without token', async () => {
    const response = await request(app.getHttpServer())
      .post('/trpc/users.createUser')
      .set('content-type', 'application/json')
      .send({
        username: 'alice',
        email: 'alice@example.com',
      })
      .expect(401);

    expect(response.body.error?.json?.data?.code ?? response.body.error?.data?.code).toBe(
      'UNAUTHORIZED',
    );
  });

  it('allows users.createUser mutation with token', () => {
    return request(app.getHttpServer())
      .post('/trpc/users.createUser')
      .set('Authorization', 'Bearer demo-token')
      .set('content-type', 'application/json')
      .send({
        username: 'alice',
        email: 'alice@example.com',
      })
      .expect(200)
      .expect({
        result: {
          data: {
            id: '1',
            username: 'alice',
            email: 'alice@example.com',
          },
        },
      });
  });
});
