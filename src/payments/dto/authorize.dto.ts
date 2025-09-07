import { IsNotEmpty, IsEmail, IsNumber, IsString, Matches } from 'class-validator';

export class AuthorizeDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{13,19}$/, { message: 'Invalid card number' })
  cardNumber: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^(0[1-9]|1[0-2])\/\d{2}$/, { message: 'Invalid expiration date format (MM/YY)' })
  expirationDate: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{3,4}$/, { message: 'Invalid CVV' })
  cvv: string;

  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  amount: number;

  @IsNotEmpty()
  @IsString()
  description: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;
}