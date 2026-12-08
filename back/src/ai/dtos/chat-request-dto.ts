import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsNotEmpty,
} from 'class-validator';

export class ChatRequestDto {
  @IsString()
  @IsNotEmpty()
  id?: string;

  @IsArray()
  messages!: unknown[];

  @IsOptional()
  @IsIn(['submit-message'])
  trigger?: 'submit-message';
}
