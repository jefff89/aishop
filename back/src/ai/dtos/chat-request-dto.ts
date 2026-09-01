import { IsArray, IsIn, IsOptional, IsString } from 'class-validator';

export class ChatRequestDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsArray()
  messages!: unknown[];

  @IsOptional()
  @IsIn(['submit-message'])
  trigger?: 'submit-message';
}
