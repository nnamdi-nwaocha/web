import { Module } from '@nestjs/common';
import { TRPCModule } from 'nestjs-trpc';
import superjson from 'superjson';
import { AppContext } from './trpc/app.context';
import { UsersRouter } from './users/users.router';

@Module({
  imports: [
    TRPCModule.forRoot({
      context: AppContext,
      transformer: superjson,
    }),
  ],
  providers: [AppContext, UsersRouter],
})
export class AppModule {}
