import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty({ message: 'Tên món không được để trống' })
  @MaxLength(100)
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'Danh mục không được để trống' })
  @MaxLength(50)
  category: string;

  @IsInt({ message: 'Giá phải là số nguyên, đơn vị đồng' })
  @Min(1, { message: 'Giá phải lớn hơn 0' })
  @Max(10_000_000)
  price: number;

  @IsOptional()
  @IsBoolean()
  hasSizeL?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category?: string;

  @IsOptional()
  @IsInt({ message: 'Giá phải là số nguyên, đơn vị đồng' })
  @Min(1, { message: 'Giá phải lớn hơn 0' })
  @Max(10_000_000)
  price?: number;

  @IsOptional()
  @IsBoolean()
  hasSizeL?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
