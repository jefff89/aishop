import { CreateTagDto } from './dtos/create-tag-dto';
import { TagsService } from './tags.service';
export declare class TagsController {
    private tagsService;
    constructor(tagsService: TagsService);
    createTag(body: CreateTagDto): Promise<void>;
}
