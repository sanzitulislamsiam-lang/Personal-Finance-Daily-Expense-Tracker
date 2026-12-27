<?php

namespace Tests\Feature;

use App\Models\Category;
use Tests\TestCase;

/** R6 */
class CategoryTest extends TestCase
{
    public function test_categories_and_subcategories(): void
    {
        $user = $this->user();
        $this->actingAs($user);
        $food = $this->category('Food & Dining');

        $this->post('/categories', ['name' => 'Snacks', 'type' => 'Expense', 'color' => '#112233', 'parent_id' => $food->id])->assertSessionHasNoErrors();
        $this->post('/categories', ['name' => 'SNACKS', 'type' => 'Expense', 'color' => '#112233', 'parent_id' => $food->id])->assertSessionHasErrors('name');
        $snacks = $user->categories()->first();
        $this->post('/categories', ['name' => 'Deep', 'type' => 'Expense', 'color' => '#112233', 'parent_id' => $snacks->id])->assertSessionHasErrors('parent_id');
        $this->post('/categories', ['name' => 'Wrong', 'type' => 'Income', 'color' => '#112233', 'parent_id' => $food->id])->assertSessionHasErrors('parent_id');
        $this->delete("/categories/{$food->id}")->assertNotFound(); // built-in

        // deleting a category keeps the transactions
        $pets = $user->categories()->create(['name' => 'Pets', 'type' => 'Expense']);
        $user->categories()->create(['name' => 'Cat food', 'type' => 'Expense', 'parent_id' => $pets->id]);
        $t = $user->transactions()->create(['account_id' => $this->account($user)->id, 'category_id' => $pets->id, 'type' => 'Expense', 'amount' => 10, 'date' => today(), 'time' => '10:00']);
        $this->delete("/categories/{$pets->id}");
        $this->assertSame(0, Category::whereIn('name', ['Pets', 'Cat food'])->count());
        $this->assertSame('Uncategorized', $t->refresh()->categoryName());
    }
}
