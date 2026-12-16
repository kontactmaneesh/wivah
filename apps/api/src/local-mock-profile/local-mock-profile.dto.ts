import { IsNotEmpty, IsObject } from 'class-validator';

export class SaveLocalMockProfileDto {
  @IsObject()
  @IsNotEmpty()
  fields!: Record<string, unknown>;
}
