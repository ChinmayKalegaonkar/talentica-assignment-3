import { IsNotEmpty, IsString, IsNumber } from 'class-validator';

export class CaptureDto {
  @IsNotEmpty()
  @IsString()
  originalTransactionId: string;

  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  amount: number;
}