import { Repository } from 'typeorm';
import { Tag } from './tags.entity';
export declare class TagsService {
    private tagRepo;
    constructor(tagRepo: Repository<Tag>);
    create(name: string): Promise<Tag>;
}
