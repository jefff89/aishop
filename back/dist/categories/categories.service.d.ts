import { Category } from './categories.entity';
import { Tag } from "../tags/tags.entity";
import { Repository } from 'typeorm';
export declare class CategoriesService {
    private categoryRepo;
    private tagRepo;
    constructor(categoryRepo: Repository<Category>, tagRepo: Repository<Tag>);
    create(data: Partial<Category> & {
        tagIds?: string[];
    }): Promise<Category>;
}
