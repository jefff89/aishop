import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class ChatMessagePartDto {
  @IsString()
  @IsIn(['text'])
  type!: 'text';

  @IsString()
  text!: string;
}

export class ChatMessageDto {
  @IsString()
  id!: string;

  @IsString()
  @IsIn(['user', 'assistant', 'system'])
  role!: 'user' | 'assistant' | 'system';

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatMessagePartDto)
  parts!: ChatMessagePartDto[];
}

export class ChatRequestDto {
  @IsString()
  @IsOptional()
  id?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  messages!: ChatMessageDto[];

  @IsString()
  @IsOptional()
  @IsIn(['submit-message'])
  trigger?: 'submit-message';
}
