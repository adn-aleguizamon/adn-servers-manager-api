import { IsNotEmpty, IsString } from 'class-validator';

export class CallbackQueryDto {
  @IsNotEmpty()
  @IsString()
  code: string;

  @IsNotEmpty()
  @IsString()
  state: string;
}
