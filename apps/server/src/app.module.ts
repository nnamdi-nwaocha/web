import { Module } from '@nestjs/common';
import { TRPCModule } from 'nestjs-trpc';
import superjson from 'superjson';
import { AppContext } from './trpc/app.context';
import { ProtectedMiddleware } from './trpc/protected.middleware';
import { UsersRouter } from './users/users.router';
import { UsersService } from './users/users.service';

@Module({
  imports: [
    TRPCModule.forRoot({
      context: AppContext,
      transformer: superjson,
    }),
  ],
  providers: [AppContext, ProtectedMiddleware, UsersService, UsersRouter],
})
export class AppModule {}
