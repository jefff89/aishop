import { CreateCategoryDto } from './dtos/create-category-dto';
import { CategoriesService } from './categories.service';
export declare class CategoriesController {
    private categoriesService;
    constructor(categoriesService: CategoriesService);
    createCategory(body: CreateCategoryDto): Promise<void>;
}
