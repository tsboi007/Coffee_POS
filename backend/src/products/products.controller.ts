import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser, CurrentUser, Roles } from '../auth/decorators';
import { CreateProductDto, UpdateProductDto } from './products.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** Mọi nhân viên đã đăng nhập. ?all=1 (chỉ admin) để xem cả món ngừng bán. */
  @Get()
  list(@Query('all') all: string | undefined, @CurrentUser() user: AuthUser) {
    return this.products.list(all === '1' && user.role === Role.ADMIN);
  }

  /** UC10 Thêm món - chỉ admin */
  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  /** UC09 Sửa giá / sửa món - chỉ admin */
  @Patch(':id')
  @Roles(Role.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }
}
