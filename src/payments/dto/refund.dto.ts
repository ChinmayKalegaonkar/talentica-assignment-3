import { IsNotEmpty, IsString, IsNumber, Matches } from 'class-validator';

export class RefundDto {
  @IsNotEmpty()
  @IsString()
  originalTransactionId: string;

  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  amount: number;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{4}$/, { message: 'Last four digits must be exactly 4 digits' })
  lastFourDigits: string;
}